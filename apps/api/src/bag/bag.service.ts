import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BAG_LIMITS, type AddBagLineInput, type BagRefusal, type StoreBag, type StoreBagLine } from '@tunivibe/schemas';
import { onSale } from '../drops/release.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashBagSecret } from './bag-token.js';
import { heldPieces, heldUntilAfterHold, isHeld } from './holds.js';

export type Tx = Prisma.TransactionClient;
const DAY = 86_400_000;

const lineInclude = {
  variant: {
    include: { productColour: { include: { colour: true, product: true, photos: { orderBy: { position: 'asc' }, take: 1 } } } },
  },
} as const satisfies Prisma.BagLineInclude;

function refuse(reason: BagRefusal, own?: boolean): never {
  throw new ConflictException(own ? { reason, own } : { reason });
}

/** Locks the sizes' stock rows, always in the same order, so two bags never hold the same last piece. */
export async function lockVariants(tx: Tx, ids: string[]): Promise<void> {
  const unique = [...new Set(ids)].sort();
  if (unique.length) await tx.$queryRaw`SELECT id FROM "Variant" WHERE id = ANY(${unique}::uuid[]) ORDER BY id FOR UPDATE`;
}

/**
 * The customer's bag (features/bag.md, D-030). Its pieces are held 15 minutes from the last one
 * added, 30 at most in all; a hold ends by the clock. Only hoodies on sale can be added.
 */
@Injectable()
export class BagService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  private async bagOf(secret: string): Promise<{ id: string }> {
    const bag = await this.prisma.bag.findUnique({ where: { tokenHash: hashBagSecret(secret) }, select: { id: true } });
    if (!bag) throw new NotFoundException();
    return bag;
  }

  async get(secret: string, now: Date): Promise<StoreBag> {
    return this.view((await this.bagOf(secret)).id, now);
  }

  /** Adds one piece, creating the bag under its secret the first time, and holds the whole bag again. */
  async add(secret: string, input: AddBagLineInput, now: Date): Promise<StoreBag> {
    // An unknown hoodie, colour or size and one not on sale are refused alike
    const variant = await this.prisma.variant.findFirst({
      where: { size: input.size, productColour: { colour: { nameKey: input.colour }, product: { slug: input.slug, ...onSale(now) } } },
      select: { id: true },
    });
    if (!variant) refuse('notOnSale');
    const tokenHash = hashBagSecret(secret);
    if (!(await this.prisma.bag.findUnique({ where: { tokenHash }, select: { id: true } }))) {
      await this.prisma.bag.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - BAG_LIMITS.keepDays * DAY) } } });
    }
    const bagId = await this.prisma.$transaction(async (tx) => {
      const bag = await tx.bag.upsert({ where: { tokenHash }, create: { tokenHash }, update: { updatedAt: now } });
      const lines = await tx.bagLine.findMany({ where: { bagId: bag.id } });
      await lockVariants(tx, [...lines.map((line) => line.variantId), variant.id]);
      const line = lines.find((one) => one.variantId === variant.id);
      const quantity = (line?.quantity ?? 0) + 1;
      if (quantity > BAG_LIMITS.perSize) refuse('sizeLimit');
      if (lines.reduce((sum, one) => sum + one.quantity, 0) + 1 > BAG_LIMITS.perBag) refuse('bagLimit');
      await this.checkFree(tx, bag.id, variant.id, quantity, line?.quantity ?? 0, now);
      if (line) await tx.bagLine.update({ where: { id: line.id }, data: { quantity } });
      else await tx.bagLine.create({ data: { bagId: bag.id, variantId: variant.id, quantity } });
      await this.holdAll(tx, bag.id, now);
      return bag.id;
    });
    return this.view(bagId, now);
  }

  /** 0 removes the line. Lowering never adds time; raising holds the whole bag again. */
  async setQuantity(secret: string, lineId: string, quantity: number, now: Date): Promise<StoreBag> {
    const bag = await this.bagOf(secret);
    const line = await this.prisma.bagLine.findFirst({ where: { id: lineId, bagId: bag.id }, include: lineInclude });
    if (!line) throw new NotFoundException();
    if (quantity <= line.quantity) {
      if (quantity === 0) await this.prisma.bagLine.delete({ where: { id: line.id } });
      else if (quantity < line.quantity) await this.prisma.bagLine.update({ where: { id: line.id }, data: { quantity } });
      await this.prisma.bag.update({ where: { id: bag.id }, data: { updatedAt: now } });
      return this.view(bag.id, now);
    }
    const onSaleNow = await this.prisma.product.count({ where: { id: line.variant.productColour.productId, ...onSale(now) } });
    if (!onSaleNow) refuse('notOnSale');
    await this.prisma.$transaction(async (tx) => {
      const lines = await tx.bagLine.findMany({ where: { bagId: bag.id } });
      await lockVariants(tx, lines.map((one) => one.variantId));
      const total = lines.reduce((sum, one) => sum + one.quantity, 0);
      if (total - line.quantity + quantity > BAG_LIMITS.perBag) refuse('bagLimit');
      await this.checkFree(tx, bag.id, line.variantId, quantity, line.quantity, now);
      await tx.bagLine.update({ where: { id: line.id }, data: { quantity } });
      await tx.bag.update({ where: { id: bag.id }, data: { updatedAt: now } });
      await this.holdAll(tx, bag.id, now);
    });
    return this.view(bag.id, now);
  }

  /** Opening the bag or "Commander": while it is held nothing changes; after, every piece still available is held again. */
  async hold(secret: string, now: Date): Promise<StoreBag> {
    const bag = await this.bagOf(secret);
    const lines = await this.prisma.bagLine.findMany({ where: { bagId: bag.id } });
    if (lines.length && !lines.some((line) => isHeld(line, now))) {
      await this.prisma.$transaction(async (tx) => {
        await lockVariants(tx, lines.map((line) => line.variantId));
        await this.holdAll(tx, bag.id, now);
        await tx.bag.update({ where: { id: bag.id }, data: { updatedAt: now } });
      });
    }
    return this.view(bag.id, now);
  }

  /** Refuses when fewer pieces are free than asked for: the stock less the pieces held in other bags. */
  private async checkFree(tx: Tx, bagId: string, variantId: string, quantity: number, own: number, now: Date): Promise<void> {
    const { stock } = await tx.variant.findUniqueOrThrow({ where: { id: variantId }, select: { stock: true } });
    const free = stock - ((await heldPieces(tx, now, [variantId], bagId)).get(variantId) ?? 0);
    if (free < quantity) refuse('taken', own > 0 && free > 0 && free <= own);
  }

  /** Holds every line still holdable, on sale and with its pieces free; the others are left unheld. Their sizes are locked. */
  private async holdAll(tx: Tx, bagId: string, now: Date): Promise<void> {
    const lines = await tx.bagLine.findMany({ where: { bagId }, include: { variant: { select: { stock: true, productColour: { select: { productId: true } } } } } });
    const onSaleIds = new Set(
      (await tx.product.findMany({ where: { id: { in: lines.map((line) => line.variant.productColour.productId) }, ...onSale(now) }, select: { id: true } })).map(
        (product) => product.id,
      ),
    );
    const others = await heldPieces(tx, now, lines.map((line) => line.variantId), bagId);
    for (const line of lines) {
      const until = heldUntilAfterHold(now, line.firstHeldAt);
      const free = line.variant.stock - (others.get(line.variantId) ?? 0);
      const holds = until !== null && onSaleIds.has(line.variant.productColour.productId) && free >= line.quantity;
      await tx.bagLine.update({
        where: { id: line.id },
        data: holds ? { heldUntil: until, firstHeldAt: line.firstHeldAt ?? now } : { heldUntil: null },
      });
    }
  }

  /** The bag as the panel shows it, for the checkout's refusals (features/orders.md). */
  viewOf(bagId: string, now: Date): Promise<StoreBag> {
    return this.view(bagId, now);
  }

  /** The bag as the panel shows it: today's prices, and nothing of a hoodie no longer on sale. */
  private async view(bagId: string, now: Date): Promise<StoreBag> {
    const lines = await this.prisma.bagLine.findMany({ where: { bagId }, orderBy: { createdAt: 'asc' }, include: lineInclude });
    const productIds = [...new Set(lines.map((line) => line.variant.productColour.productId))];
    const onSaleIds = new Set((await this.prisma.product.findMany({ where: { id: { in: productIds }, ...onSale(now) }, select: { id: true } })).map((p) => p.id));
    const others = await heldPieces(this.prisma, now, lines.map((line) => line.variantId), bagId);
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    let heldUntil: Date | null = null;
    let subtotal = 0;
    const shown = lines.map((line): StoreBagLine => {
      const { colour, product, photos } = line.variant.productColour;
      if (!onSaleIds.has(product.id) || product.slug === null || product.priceMillimes === null) return { id: line.id, quantity: line.quantity, state: 'gone' };
      const free = line.variant.stock - (others.get(line.variantId) ?? 0);
      const held = isHeld(line, now);
      const state = held ? 'held' : free >= line.quantity ? 'notHeld' : 'unavailable';
      // The bag's countdown ends when its first piece stops being held
      if (held && (heldUntil === null || line.heldUntil! < heldUntil)) heldUntil = line.heldUntil;
      if (state !== 'unavailable') subtotal += product.priceMillimes * line.quantity;
      const room = BAG_LIMITS.perBag - count + line.quantity;
      return {
        id: line.id,
        quantity: line.quantity,
        state,
        slug: product.slug,
        name: product.name,
        line: product.line,
        colour: { key: colour.nameKey, nameFr: colour.nameFr, nameEn: colour.nameEn },
        size: line.variant.size,
        priceMillimes: product.priceMillimes,
        photo: photos[0] ? this.photos.toDto(photos[0]) : null,
        holdable: heldUntilAfterHold(now, line.firstHeldAt) !== null,
        max: Math.max(0, Math.min(BAG_LIMITS.perSize, free, room)),
      };
    });
    return { now: now.toISOString(), heldUntil: (heldUntil as Date | null)?.toISOString() ?? null, lines: shown, count, subtotalMillimes: subtotal };
  }
}
