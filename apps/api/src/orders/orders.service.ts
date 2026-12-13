import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  actionsOf,
  deliveryCost,
  normalizePhone,
  ORDER_EMAILS,
  emailsOf,
  ORDER_LIMITS,
  ORDER_STATUSES,
  orderLabel,
  parseOrderLabel,
  tunisMoment,
  tunisParts,
  type CorrectOrderInput,
  type Governorate,
  type OrderDetail,
  type OrderEmail,
  type OrderEventType,
  type OrderList,
  type OrderMove,
  type OrderSlip,
  type OrderStatus,
  type ShipInput,
} from '@tunivibe/schemas';
import type { Prisma } from '../generated/prisma/client.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { OrderMailer } from './order-mailer.js';
import { ordersCsv, type CsvOrder } from './orders-csv.js';

/** The moves of "Statuses and moves" (features/orders.md): from where, to where, and what goes with them. */
const MOVES: Record<OrderMove, { from: OrderStatus[]; to: OrderStatus; event: OrderEventType; email?: OrderEmail; restock?: boolean }> = {
  confirm: { from: ['toConfirm'], to: 'beingPrepared', event: 'confirmed', email: 'confirmed' },
  'no-answer': { from: ['toConfirm'], to: 'toConfirm', event: 'noAnswer' },
  cancel: { from: ['toConfirm', 'beingPrepared'], to: 'cancelled', event: 'cancelled', email: 'cancelled', restock: true },
  deliver: { from: ['onItsWay'], to: 'delivered', event: 'delivered' },
  return: { from: ['onItsWay'], to: 'returned', event: 'returned', restock: true },
};

const changed = () => new ConflictException({ reason: 'changed', message: 'Cette commande a changé. Recharge-la.' });
const DAY = 86_400_000;

type ParsedCorrection = Omit<CorrectOrderInput, 'postalCode'> & { postalCode?: string };
type ParsedListQuery = { status: OrderStatus | 'all'; q?: string; period: 'today' | '7d' | '30d' | 'all'; page: number };

const detailInclude = {
  lines: { orderBy: { id: 'asc' }, include: { variant: { include: { productColour: { include: { photos: { orderBy: { position: 'asc' }, take: 1 } } } } } } },
  events: { orderBy: { createdAt: 'asc' }, include: { teamMember: { select: { name: true } } } },
  deliveryCompany: true,
} as const satisfies Prisma.OrderInclude;

/** The team's orders (features/orders.md, "The team: Commandes"). */
@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: OrderMailer,
    private readonly settings: SettingsService,
    private readonly photos: PhotosService,
  ) {}

  private async find(label: string): Promise<{ id: string; number: number; status: OrderStatus }> {
    const number = parseOrderLabel(label);
    const order = number === null ? null : await this.prisma.order.findUnique({ where: { number }, select: { id: true, number: true, status: true } });
    if (!order) throw new NotFoundException();
    return order;
  }

  // ——— The list and the export

  private where(query: ParsedListQuery, now: Date): Prisma.OrderWhereInput {
    const where: Prisma.OrderWhereInput = {};
    if (query.period === 'today') where.createdAt = { gte: new Date(tunisMoment(tunisParts(now.toISOString()).day, '00:00')!) };
    else if (query.period !== 'all') where.createdAt = { gte: new Date(now.getTime() - (query.period === '7d' ? 7 : 30) * DAY) };
    const q = query.q?.trim();
    if (q) {
      const number = parseOrderLabel(q);
      const phone = normalizePhone(q);
      where.OR = [
        ...(number !== null ? [{ number }] : []),
        ...(phone ? [{ phone }] : []),
        { firstName: { contains: q, mode: 'insensitive' } },
        { lastName: { contains: q, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async list(query: ParsedListQuery, now: Date): Promise<OrderList> {
    const base = this.where(query, now);
    const where = query.status === 'all' ? base : { ...base, status: query.status };
    const [groups, total] = await Promise.all([this.prisma.order.groupBy({ by: ['status'], where: base, _count: true }), this.prisma.order.count({ where })]);
    const counts = Object.fromEntries([...ORDER_STATUSES, 'all'].map((status) => [status, 0])) as OrderList['counts'];
    for (const group of groups) {
      counts[group.status] = group._count;
      counts.all += group._count;
    }
    const orders = await this.prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (query.page - 1) * ORDER_LIMITS.pageSize,
      take: ORDER_LIMITS.pageSize,
      include: { lines: { select: { quantity: true } }, _count: { select: { events: { where: { type: 'noAnswer' } } } } },
    });
    const refused = await this.refusedByPhone(orders.map((order) => order.phone));
    return {
      items: orders.map((order) => ({
        number: orderLabel(order.number),
        placedAt: order.createdAt.toISOString(),
        customer: `${order.firstName} ${order.lastName}`,
        phone: order.phone,
        city: order.city,
        pieces: order.lines.reduce((sum, line) => sum + line.quantity, 0),
        payment: order.payment,
        status: order.status,
        totalMillimes: order.totalMillimes,
        noAnswers: order._count.events,
        refused: (refused.get(order.phone) ?? 0) - (order.status === 'returned' ? 1 : 0),
      })),
      total,
      page: query.page,
      pages: Math.max(1, Math.ceil(total / ORDER_LIMITS.pageSize)),
      counts,
    };
  }

  private async refusedByPhone(phones: string[]): Promise<Map<string, number>> {
    if (!phones.length) return new Map();
    const groups = await this.prisma.order.groupBy({ by: ['phone'], where: { status: 'returned', phone: { in: [...new Set(phones)] } }, _count: true });
    return new Map(groups.map((group) => [group.phone, group._count]));
  }

  async exportCsv(query: ParsedListQuery, now: Date): Promise<string> {
    const base = this.where(query, now);
    const orders = await this.prisma.order.findMany({
      where: query.status === 'all' ? base : { ...base, status: query.status },
      orderBy: { createdAt: 'desc' },
      include: { lines: { orderBy: { id: 'asc' } }, deliveryCompany: { select: { name: true } } },
    });
    return ordersCsv(
      orders.map(
        (order): CsvOrder => ({
          ...order,
          governorate: order.governorate as Governorate,
          deliveryCompany: order.deliveryCompany?.name ?? null,
        }),
      ),
    );
  }

  // ——— One order

  async detail(label: string): Promise<OrderDetail> {
    const { id } = await this.find(label);
    const order = await this.prisma.order.findUniqueOrThrow({ where: { id }, include: detailInclude });
    const [earlierOrders, refused] = await Promise.all([
      this.prisma.order.count({ where: { phone: order.phone, createdAt: { lt: order.createdAt }, id: { not: order.id } } }),
      this.prisma.order.count({ where: { phone: order.phone, status: 'returned', id: { not: order.id } } }),
    ]);
    const lastTry = new Map<OrderEmail, boolean>();
    for (const event of order.events) {
      if (event.type !== 'emailSent' && event.type !== 'emailFailed') continue;
      const email = (event.detail as { email?: OrderEmail }).email;
      if (email) lastTry.set(email, event.type === 'emailSent');
    }
    return {
      number: orderLabel(order.number),
      status: order.status,
      placedAt: order.createdAt.toISOString(),
      locale: order.locale === 'en' ? 'en' : 'fr',
      customer: { firstName: order.firstName, lastName: order.lastName, email: order.email, phone: order.phone },
      address: {
        firstName: order.firstName,
        lastName: order.lastName,
        address: order.address,
        city: order.city,
        governorate: order.governorate as Governorate,
        postalCode: order.postalCode,
      },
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
      payment: order.payment,
      subtotalMillimes: order.subtotalMillimes,
      deliveryMillimes: order.deliveryMillimes,
      totalMillimes: order.totalMillimes,
      delivery: { area: order.deliveryAreaName, daysFrom: order.deliveryDaysFrom, daysTo: order.deliveryDaysTo },
      deliveryCompany: order.deliveryCompany ? { id: order.deliveryCompany.id, name: order.deliveryCompany.name } : null,
      trackingNumber: order.trackingNumber,
      note: order.note,
      earlierOrders,
      refused,
      noAnswers: order.events.filter((event) => event.type === 'noAnswer').length,
      events: order.events.map((event) => ({
        type: event.type,
        at: event.createdAt.toISOString(),
        by: event.teamMember?.name ?? null,
        detail: event.detail as Record<string, unknown>,
      })),
      failedEmails: ORDER_EMAILS.filter((email) => lastTry.get(email) === false),
      actions: actionsOf(order.status),
    };
  }

  // ——— The moves

  async move(label: string, action: OrderMove, from: OrderStatus, memberId: string): Promise<OrderDetail> {
    const order = await this.find(label);
    const rule = MOVES[action];
    if (!rule.from.includes(from)) throw changed();
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({ where: { id: order.id, status: from }, data: { status: rule.to } });
      if (!count) throw changed();
      await tx.orderEvent.create({ data: { orderId: order.id, type: rule.event, teamMemberId: memberId } });
      if (rule.restock) {
        const lines = await tx.orderLine.findMany({ where: { orderId: order.id, variantId: { not: null } } });
        for (const line of lines) await tx.variant.updateMany({ where: { id: line.variantId! }, data: { stock: { increment: line.quantity } } });
      }
    });
    if (rule.email) await this.mailer.send(order.id, rule.email, memberId);
    return this.detail(label);
  }

  /** "Expédier" from En préparation; from En route it only corrects the company and the number. */
  async ship(label: string, input: ShipInput, memberId: string): Promise<OrderDetail> {
    const order = await this.find(label);
    const company = await this.prisma.deliveryCompany.findUnique({ where: { id: input.companyId } });
    if (!company || (input.from === 'beingPrepared' && company.hiddenAt)) {
      throw new BadRequestException({ message: 'Invalid input', issues: [{ path: 'companyId', message: 'Choisis un transporteur.' }] });
    }
    if (input.from !== 'beingPrepared' && input.from !== 'onItsWay') throw changed();
    const shipping = input.from === 'beingPrepared';
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id: order.id, status: input.from },
        data: { status: 'onItsWay', deliveryCompanyId: company.id, trackingNumber: input.trackingNumber },
      });
      if (!count) throw changed();
      await tx.orderEvent.create({
        data: { orderId: order.id, type: shipping ? 'shipped' : 'trackingCorrected', teamMemberId: memberId, detail: { company: company.name, trackingNumber: input.trackingNumber } },
      });
    });
    if (shipping) await this.mailer.send(order.id, 'shipped', memberId);
    return this.detail(label);
  }

  async saveNote(label: string, note: string): Promise<OrderDetail> {
    const order = await this.find(label);
    await this.prisma.order.update({ where: { id: order.id }, data: { note } });
    return this.detail(label);
  }

  /** "Corriger": the customer's details and address, never the price (features/orders.md). */
  async correct(label: string, input: ParsedCorrection, memberId: string): Promise<OrderDetail> {
    const { id } = await this.find(label);
    if (input.from !== 'toConfirm' && input.from !== 'beingPrepared') throw changed();
    const before = await this.prisma.order.findUniqueOrThrow({ where: { id } });
    if (input.governorate !== before.governorate) {
      const cost = deliveryCost(await this.settings.storeDelivery(), input.governorate as Governorate, before.subtotalMillimes);
      if (!cost || cost.priceMillimes !== before.deliveryMillimes) {
        throw new ConflictException({ reason: 'deliveryPrice', message: 'La livraison dans ce gouvernorat coûte un autre prix : annule la commande et laisse le client commander à nouveau.' });
      }
    }
    const after = {
      email: input.email,
      phone: input.phone,
      firstName: input.firstName,
      lastName: input.lastName,
      address: input.address,
      city: input.city,
      governorate: input.governorate,
      postalCode: input.postalCode ?? null,
    };
    const keys = Object.keys(after) as (keyof typeof after)[];
    const changedKeys = keys.filter((key) => before[key] !== after[key]);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({ where: { id, status: input.from }, data: after });
      if (!count) throw changed();
      if (changedKeys.length) {
        await tx.orderEvent.create({
          data: {
            orderId: id,
            type: 'detailsCorrected',
            teamMemberId: memberId,
            detail: {
              before: Object.fromEntries(changedKeys.map((key) => [key, before[key]])),
              after: Object.fromEntries(changedKeys.map((key) => [key, after[key]])),
            },
          },
        });
      }
    });
    return this.detail(label);
  }

  async resend(label: string, email: string, memberId: string): Promise<{ sent: boolean }> {
    if (!(ORDER_EMAILS as readonly string[]).includes(email)) {
      throw new BadRequestException({ message: 'Invalid input', issues: [{ path: 'email', message: "Cet e-mail n'existe pas." }] });
    }
    const order = await this.find(label);
    // Only an e-mail that still fits the order (the page offers no other): it moved meanwhile
    if (!emailsOf(order.status).includes(email as OrderEmail)) throw changed();
    return { sent: await this.mailer.send(order.id, email as OrderEmail, memberId) };
  }

  // ——— The delivery slips

  async slips(labels: string[]): Promise<OrderSlip[]> {
    const numbers = labels.map((label) => parseOrderLabel(label));
    if (!numbers.length || numbers.length > ORDER_LIMITS.slipsAtOnce || numbers.some((number) => number === null)) {
      throw new BadRequestException({ message: 'Invalid input', issues: [{ path: 'numbers', message: 'Entre 1 et 50 commandes.' }] });
    }
    const [orders, contact] = await Promise.all([
      this.prisma.order.findMany({
        where: { number: { in: numbers as number[] }, status: { not: 'cancelled' } },
        orderBy: { number: 'asc' },
        include: { lines: { orderBy: { id: 'asc' } }, deliveryCompany: { select: { name: true } } },
      }),
      this.settings.contact(),
    ]);
    return orders.map((order) => ({
      number: orderLabel(order.number),
      placedAt: order.createdAt.toISOString(),
      shop: { email: contact.email, phone: contact.phone },
      recipient: {
        firstName: order.firstName,
        lastName: order.lastName,
        phone: order.phone,
        address: order.address,
        city: order.city,
        governorate: order.governorate as Governorate,
        postalCode: order.postalCode,
      },
      lines: order.lines.map((line) => ({
        name: line.name,
        line: line.line,
        colourNameFr: line.colourNameFr,
        colourNameEn: line.colourNameEn,
        size: line.size,
        quantity: line.quantity,
        priceMillimes: line.priceMillimes,
      })),
      toCollectMillimes: order.totalMillimes,
      deliveryCompany: order.deliveryCompany?.name ?? null,
      trackingNumber: order.trackingNumber,
    }));
  }
}
