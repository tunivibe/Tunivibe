import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AUDIENCES,
  SIZES,
  stockState,
  type ProductDetail,
  type ProductDropRef,
  type ProductList,
  type ProductListItem,
  type ShownStatus,
  type Size,
} from '@tunivibe/schemas';
import { z } from 'zod';
import { toColourRef } from '../colours/colours.service.js';
import { RunAgain, runSave, type Tx } from '../common/saving.js';
import { searchable } from '../common/text.js';
import { firstSeen, isNotOut, lockDrop, noteReleaseBefore, onSale, stateOf, withOnline } from '../drops/release.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const PAGE_SIZE = 20;
const SHOWN_STATUSES = ['live', 'ready', 'draft', 'soldOut'] as const satisfies readonly ShownStatus[];

export const productListQuerySchema = z.object({
  search: z.string().trim().max(80).default(''),
  audience: z.enum(AUDIENCES).optional(),
  status: z.enum(SHOWN_STATUSES).optional(),
  /** The id of a drop, or the hoodies without one */
  drop: z.union([z.uuid(), z.literal('none')]).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export type ProductListQuery = z.infer<typeof productListQuerySchema>;

/** A hoodie with its drop, and its colours, photos and stock, each in order. */
export const wholeProduct = {
  drop: { include: withOnline },
  colours: {
    orderBy: { position: 'asc' },
    include: { colour: true, photos: { orderBy: { position: 'asc' } }, variants: true },
  },
} as const satisfies Prisma.ProductInclude;

export type WholeProduct = Prisma.ProductGetPayload<{ include: typeof wholeProduct }>;

const inStock = { some: { variants: { some: { stock: { gt: 0 } } } } } satisfies Prisma.ProductColourListRelationFilter;
const nothingInStock = { none: { variants: { some: { stock: { gt: 0 } } } } } satisfies Prisma.ProductColourListRelationFilter;

/**
 * Two statuses aren't stored: "ready" is an online hoodie whose drop isn't out, and
 * "sold out" one that is on sale without a single piece left.
 */
const statusFilters: Record<ShownStatus, (now: Date) => Prisma.ProductWhereInput> = {
  draft: () => ({ status: 'draft' }),
  ready: (now) => ({ status: 'live', drop: isNotOut(now) }),
  live: (now) => ({ ...onSale(now), colours: inStock }),
  soldOut: (now) => ({ ...onSale(now), colours: nothingInStock }),
};

/**
 * Until the transaction ends, other saves and deletions of this hoodie wait, and those of
 * its drop too. Sales don't: they only touch the stock. Returns the id of its drop.
 * The drop is locked first, as when the drop itself is saved, so they never wait for each other.
 */
export async function lockProduct(tx: Tx, id: string): Promise<string | null> {
  const dropOf = async () => (await tx.product.findUnique({ where: { id }, select: { dropId: true } }))?.dropId ?? null;
  const dropId = await dropOf();
  if (dropId) await lockDrop(tx, dropId);
  await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id}::uuid FOR UPDATE`;
  // It was put in a drop, or taken out of one, while this waited
  if ((await dropOf()) !== dropId) throw new RunAgain();
  return dropId;
}

function dropRef(drop: WholeProduct['drop'], now: Date): ProductDropRef | null {
  if (!drop) return null;
  return { id: drop.id, name: drop.name, releaseAt: drop.releaseAt?.toISOString() ?? null, state: stateOf(drop, now) };
}

/** In a LIKE pattern, % and _ stand for anything: make them ordinary characters. */
const literal = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/** The hoodies, as the dashboard reads them (features/hoodies.md). Saving is in save-product.ts. */
@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  async get(id: string): Promise<ProductDetail> {
    const product = await this.prisma.product.findUnique({ where: { id }, include: wholeProduct });
    if (!product) throw new NotFoundException();
    return this.detailOf(product);
  }

  /** The hoodie's page, with the pieces ordered but not sent yet beside each stock number (features/orders.md). */
  async detailOf(product: WholeProduct): Promise<ProductDetail> {
    const variantIds = product.colours.flatMap((entry) => entry.variants.map((variant) => variant.id));
    const pending = await this.prisma.orderLine.groupBy({
      by: ['variantId'],
      where: { variantId: { in: variantIds }, order: { status: { in: ['toConfirm', 'beingPrepared'] } } },
      _sum: { quantity: true },
    });
    return this.toDetail(product, new Map(pending.map((row) => [row.variantId!, row._sum.quantity ?? 0])));
  }

  async list({ search, audience, status, drop, page }: ProductListQuery): Promise<ProductList> {
    const now = new Date();
    const where: Prisma.ProductWhereInput = {
      ...(search ? { searchText: { contains: literal(searchable(search)) } } : {}),
      ...(audience ? { audience } : {}),
      ...(status ? statusFilters[status](now) : {}),
      ...(drop ? { dropId: drop === 'none' ? null : drop } : {}),
    };
    const total = await this.prisma.product.count({ where });
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const shown = Math.min(page, pages);
    const products = await this.prisma.product.findMany({
      where,
      include: wholeProduct,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (shown - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });
    return { items: products.map((product) => this.toListItem(product, now)), total, page: shown, pages };
  }

  async remove(id: string): Promise<void> {
    const photoIds = await runSave(this.prisma, async (tx) => {
      // Waits for a colleague's save to finish, as saves do for each other
      const dropId = await lockProduct(tx, id);
      // A hoodie somebody ordered stays: it can be switched to Brouillon (features/orders.md)
      if (await tx.orderLine.count({ where: { productId: id } })) throw new ConflictException({ reason: 'ordered' });
      if (dropId) await noteReleaseBefore(tx, dropId, new Date());
      const photos = await tx.photo.findMany({ where: { productColour: { productId: id } }, select: { id: true } });
      const ids = photos.map((photo) => photo.id);
      await tx.photo.deleteMany({ where: { id: { in: ids } } });
      const { count } = await tx.product.deleteMany({ where: { id } });
      if (count === 0) throw new NotFoundException();
      return ids;
    });
    await this.photos.removeFiles(photoIds);
  }

  toDetail(product: WholeProduct, toSend: ReadonlyMap<string, number> = new Map()): ProductDetail {
    const now = new Date();
    const { id, name, slug, priceMillimes, audience, status, line, lineSource, summary, description, fit, care, version, recentSaveIds } = product;
    return {
      id, name, slug, priceMillimes, audience, status, line, lineSource, summary, description, fit, care, version, recentSaveIds,
      sizes: SIZES.filter((size) => product.sizes.includes(size)),
      firstLiveAt: firstSeen(product, now)?.toISOString() ?? null,
      drop: dropRef(product.drop, now),
      colours: product.colours.map((entry) => ({
        colour: toColourRef(entry.colour),
        photos: entry.photos.map((photo) => this.photos.toDto(photo)),
        stock: Object.fromEntries(entry.variants.map((variant) => [variant.size, variant.stock])),
        toSend: Object.fromEntries(entry.variants.flatMap((variant) => (toSend.get(variant.id) ? [[variant.size, toSend.get(variant.id)!]] : []))),
      })),
    };
  }

  toListItem(product: WholeProduct, now: Date): ProductListItem {
    const drop = dropRef(product.drop, now);
    const stock = SIZES.filter((size) => product.sizes.includes(size)).flatMap((size) => this.sizeTotal(product, size) ?? []);
    const main = product.colours[0]?.photos[0];
    return {
      id: product.id,
      name: product.name,
      line: product.line,
      audience: product.audience,
      priceMillimes: product.priceMillimes,
      status: this.shownStatus(product, drop, stock),
      photo: main ? this.photos.toDto(main) : null,
      stock,
      drop,
    };
  }

  private shownStatus(product: WholeProduct, drop: ProductDropRef | null, stock: ProductListItem['stock']): ShownStatus {
    if (product.status === 'draft') return 'draft';
    if (drop && drop.state !== 'out') return 'ready';
    return stock.every((entry) => entry.total === 0) ? 'soldOut' : 'live';
  }

  /** The pieces of all colours together; one colour running low is enough to warn. */
  private sizeTotal(product: WholeProduct, size: Size): ProductListItem['stock'][number] | null {
    const pieces = product.colours.flatMap((entry) => entry.variants.filter((variant) => variant.size === size).map((variant) => variant.stock));
    if (pieces.length === 0) return null;
    const total = pieces.reduce((sum, count) => sum + count, 0);
    const state = total === 0 ? 'out' : pieces.some((count) => stockState(count) !== 'ok') ? 'low' : 'ok';
    return { size, total, state };
  }
}
