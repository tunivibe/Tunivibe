import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  deliveryCost,
  orderLabel,
  type CheckoutOrder,
  type Governorate,
  type StoreOrderPlaced,
  type StoreOrderRefusal,
} from '@tunivibe/schemas';
import { hashBagSecret } from '../bag/bag-token.js';
import { BagService, lockVariants, type Tx } from '../bag/bag.service.js';
import { heldPieces } from '../bag/holds.js';
import { onSale } from '../drops/release.js';
import { Prisma } from '../generated/prisma/client.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { OrderMailer } from './order-mailer.js';

/** Thrown inside the transaction to refuse; answered after it. */
class Refused extends Error {
  constructor(readonly refusal: { reason: 'bagChanged' } | Exclude<StoreOrderRefusal, { reason: 'bagChanged' }>) {
    super(refusal.reason);
  }
}

/** Thrown inside the transaction when another try with the same key placed the order meanwhile. */
class AlreadyPlaced extends Error {
  constructor(readonly orderId: string) {
    super('already placed');
  }
}

const placedInclude = {
  lines: { orderBy: { id: 'asc' }, include: { variant: { include: { productColour: { include: { photos: { orderBy: { position: 'asc' }, take: 1 } } } } } } },
} as const satisfies Prisma.OrderInclude;

/**
 * Turns a bag into an order paid on delivery (features/orders.md, "Placing the order"): in one
 * transaction that locks the bag and its sizes as holding does, so the last piece can't be sold twice.
 */
@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bags: BagService,
    private readonly settings: SettingsService,
    private readonly photos: PhotosService,
    private readonly mailer: OrderMailer,
  ) {}

  async place(secret: string, input: CheckoutOrder, now: Date): Promise<StoreOrderPlaced> {
    const known = await this.prisma.order.findUnique({ where: { key: input.key }, select: { id: true } });
    if (known) return this.placed(known.id);
    const bag = await this.prisma.bag.findUnique({ where: { tokenHash: hashBagSecret(secret) }, select: { id: true } });
    if (!bag) throw new NotFoundException();
    const delivery = await this.settings.storeDelivery();

    let orderId: string;
    try {
      orderId = await this.prisma.$transaction((tx) => this.write(tx, bag.id, input, delivery, now));
    } catch (error) {
      if (error instanceof AlreadyPlaced) return this.placed(error.orderId);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const again = await this.prisma.order.findUnique({ where: { key: input.key }, select: { id: true } });
        if (again) return this.placed(again.id);
      }
      if (!(error instanceof Refused)) throw error;
      if (error.refusal.reason === 'bagChanged') throw new ConflictException({ reason: 'bagChanged', bag: await this.bags.viewOf(bag.id, now) });
      throw new ConflictException(error.refusal);
    }

    await this.mailer.send(orderId, 'received');
    await this.mailer.send(orderId, 'team');
    return this.placed(orderId);
  }

  private async write(tx: Tx, bagId: string, input: CheckoutOrder, delivery: Awaited<ReturnType<SettingsService['storeDelivery']>>, now: Date): Promise<string> {
    // The bag first, then its sizes, in the order holding takes them
    await tx.$queryRaw`SELECT id FROM "Bag" WHERE id = ${bagId}::uuid FOR UPDATE`;
    const already = await tx.order.findUnique({ where: { key: input.key }, select: { id: true } });
    if (already) throw new AlreadyPlaced(already.id);

    const lines = await tx.bagLine.findMany({
      where: { bagId },
      orderBy: { createdAt: 'asc' },
      include: { variant: { include: { productColour: { include: { colour: true, product: true } } } } },
    });
    if (!lines.length) throw new Refused({ reason: 'bagChanged' });
    await lockVariants(tx, lines.map((line) => line.variantId));

    const productIds = [...new Set(lines.map((line) => line.variant.productColour.productId))];
    const onSaleIds = new Set((await tx.product.findMany({ where: { id: { in: productIds }, ...onSale(now) }, select: { id: true } })).map((p) => p.id));
    const others = await heldPieces(tx, now, lines.map((line) => line.variantId), bagId);
    let subtotal = 0;
    for (const line of lines) {
      const { product } = line.variant.productColour;
      const { stock } = await tx.variant.findUniqueOrThrow({ where: { id: line.variantId }, select: { stock: true } });
      const free = stock - (others.get(line.variantId) ?? 0);
      if (!onSaleIds.has(product.id) || product.slug === null || product.priceMillimes === null || free < line.quantity) throw new Refused({ reason: 'bagChanged' });
      subtotal += product.priceMillimes * line.quantity;
    }

    const cost = deliveryCost(delivery, input.governorate as Governorate, subtotal);
    if (!cost) throw new Refused({ reason: 'noDelivery' });
    const total = subtotal + cost.priceMillimes;
    if (total !== input.totalMillimes) throw new Refused({ reason: 'totalChanged', subtotalMillimes: subtotal, deliveryMillimes: cost.priceMillimes, totalMillimes: total });

    for (const line of lines) await tx.variant.update({ where: { id: line.variantId }, data: { stock: { decrement: line.quantity } } });
    const order = await tx.order.create({
      data: {
        key: input.key,
        locale: input.locale,
        email: input.email,
        phone: input.phone,
        firstName: input.firstName,
        lastName: input.lastName,
        address: input.address,
        city: input.city,
        governorate: input.governorate,
        postalCode: input.postalCode ?? null,
        subtotalMillimes: subtotal,
        deliveryMillimes: cost.priceMillimes,
        totalMillimes: total,
        deliveryAreaName: cost.area,
        deliveryDaysFrom: cost.daysFrom,
        deliveryDaysTo: cost.daysTo,
        lines: {
          create: lines.map((line) => {
            const { colour, product } = line.variant.productColour;
            return {
              variantId: line.variantId,
              productId: product.id,
              slug: product.slug!,
              name: product.name,
              line: product.line,
              colourKey: colour.nameKey,
              colourNameFr: colour.nameFr,
              colourNameEn: colour.nameEn,
              size: line.variant.size,
              quantity: line.quantity,
              priceMillimes: product.priceMillimes!,
            };
          }),
        },
        events: { create: { type: 'placed' } },
      },
      select: { id: true },
    });
    await tx.bagLine.deleteMany({ where: { bagId } });
    return order.id;
  }

  /** The order as the "order received" page shows it. */
  private async placed(orderId: string): Promise<StoreOrderPlaced> {
    const order = await this.prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: placedInclude });
    const contact = await this.settings.contact();
    return {
      number: orderLabel(order.number),
      firstName: order.firstName,
      email: order.email,
      lines: order.lines.map((line) => {
        const photo = line.variant?.productColour.photos[0];
        return {
          name: line.name,
          line: line.line,
          colourNameFr: line.colourNameFr,
          colourNameEn: line.colourNameEn,
          size: line.size,
          quantity: line.quantity,
          priceMillimes: line.priceMillimes,
          photo: photo ? this.photos.toDto(photo) : null,
        };
      }),
      subtotalMillimes: order.subtotalMillimes,
      deliveryMillimes: order.deliveryMillimes,
      totalMillimes: order.totalMillimes,
      delivery: { area: order.deliveryAreaName, daysFrom: order.deliveryDaysFrom, daysTo: order.deliveryDaysTo },
      address: {
        firstName: order.firstName,
        lastName: order.lastName,
        address: order.address,
        city: order.city,
        governorate: order.governorate as Governorate,
        postalCode: order.postalCode,
      },
      contactEmail: contact.email,
    };
  }
}
