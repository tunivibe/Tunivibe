import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { DropConflict, DropDetail, DropListItem } from '@tunivibe/schemas';
import { runSave, type Tx } from '../common/saving.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProductsService, wholeProduct } from '../products/products.service.js';
import { lockDrop, noteReleaseBefore, outSince, statusesOf, withOnline } from './release.js';

export const conflict = (body: DropConflict) => new ConflictException(body);

/** Locks the hoodies of a drop, and the ones that may join it, always in the same order. The drop must be locked already. */
export async function lockHoodies(tx: Tx, dropId: string, joining: string[] = []): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "dropId" = ${dropId}::uuid OR "id" = ANY(${joining}::uuid[]) ORDER BY "id" FOR UPDATE`;
}

/**
 * Takes hoodies out of their drop. If it isn't out they go back to draft: without a drop,
 * they would otherwise be on sale at once. Their version goes up, even for one that was
 * already a draft: a colleague who opened its page when it was hidden must not put it on
 * sale by saving it.
 */
export async function leaveDrop(tx: Tx, productIds: string[], isOut: boolean): Promise<void> {
  await tx.product.updateMany({
    where: { id: { in: productIds } },
    data: { dropId: null, dropPosition: null, ...(isOut ? {} : { status: 'draft', version: { increment: 1 } }) },
  });
}

/** The drops, as the dashboard reads them (features/drops.md). Saving is in save-drop.ts. */
@Injectable()
export class DropsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
  ) {}

  async list(): Promise<DropListItem[]> {
    const now = new Date();
    const found = await this.prisma.drop.findMany({
      include: { products: { select: { status: true } } },
      orderBy: [{ releaseAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
    });
    const drops = found.map(({ products, ...drop }) => {
      const online = products.filter((product) => product.status === 'live').length;
      return { ...drop, hoodies: products.length, drafts: products.length - online, _count: { products: online } };
    });
    const statuses = statusesOf(drops, now);
    const pieces = await this.piecesOf(drops.map((drop) => drop.id));
    return drops.map((drop) => ({
      id: drop.id,
      name: drop.name,
      introFr: drop.introFr,
      releaseAt: drop.releaseAt?.toISOString() ?? null,
      outAt: outSince(drop, now)?.toISOString() ?? null,
      announced: drop.announced,
      status: statuses.get(drop.id)!,
      hoodies: drop.hoodies,
      drafts: drop.drafts,
      piecesSold: pieces.get(drop.id)?.sold ?? 0,
      piecesLeft: pieces.get(drop.id)?.left ?? 0,
    }));
  }

  /** Per drop, the pieces of its hoodies sold (orders neither cancelled nor returned) and left to sell (features/orders.md). */
  private async piecesOf(dropIds: string[]): Promise<Map<string, { sold: number; left: number }>> {
    const pieces = new Map(dropIds.map((id) => [id, { sold: 0, left: 0 }]));
    if (!dropIds.length) return pieces;
    const [lines, variants] = await Promise.all([
      this.prisma.orderLine.findMany({
        where: { product: { dropId: { in: dropIds } }, order: { status: { notIn: ['cancelled', 'returned'] } } },
        select: { quantity: true, product: { select: { dropId: true } } },
      }),
      this.prisma.variant.findMany({ where: { productColour: { product: { dropId: { in: dropIds } } } }, select: { stock: true, productColour: { select: { product: { select: { dropId: true } } } } } }),
    ]);
    for (const line of lines) pieces.get(line.product.dropId!)!.sold += line.quantity;
    for (const variant of variants) pieces.get(variant.productColour.product.dropId!)!.left += variant.stock;
    return pieces;
  }

  get(id: string): Promise<DropDetail> {
    return this.read(this.prisma, id, new Date());
  }

  /** One drop at a given moment; also from inside a save, to answer with what it has just written. */
  async read(db: Tx, id: string, now: Date): Promise<DropDetail> {
    const drop = await db.drop.findUnique({
      where: { id },
      include: { ...withOnline, products: { include: wholeProduct, orderBy: { dropPosition: 'asc' } } },
    });
    if (!drop) throw new NotFoundException();
    // Whether the store shows it depends on the others
    const all = await db.drop.findMany({ select: { id: true, releaseAt: true, releasedAt: true, ...withOnline } });
    const { name, introFr, introEn, announced, version, recentSaveIds } = drop;
    return {
      id, name, introFr, introEn, announced, version, recentSaveIds,
      releaseAt: drop.releaseAt?.toISOString() ?? null,
      outAt: outSince(drop, now)?.toISOString() ?? null,
      status: statusesOf(all, now).get(id)!,
      hoodies: drop.products.map((product) => this.products.toListItem(product, now)),
    };
  }

  /** Once out, a drop stays; before that, its hoodies are kept, in draft. */
  async remove(id: string): Promise<void> {
    await runSave(this.prisma, async (tx) => {
      await lockDrop(tx, id);
      const drop = await tx.drop.findUnique({ where: { id }, select: { id: true } });
      if (!drop) throw new NotFoundException();
      if (await noteReleaseBefore(tx, id, new Date())) throw conflict({ reason: 'out' });
      await lockHoodies(tx, id);
      const hoodies = await tx.product.findMany({ where: { dropId: id }, select: { id: true } });
      await leaveDrop(tx, hoodies.map((hoodie) => hoodie.id), false);
      await tx.drop.delete({ where: { id } });
    });
  }
}
