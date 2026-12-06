import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AUDIENCES,
  SIZES,
  stockState,
  type ProductDetail,
  type ProductList,
  type ProductListItem,
  type ShownStatus,
  type Size,
} from '@tunivibe/schemas';
import { z } from 'zod';
import { toColourRef } from '../colours/colours.service.js';
import { searchable } from '../common/text.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const PAGE_SIZE = 20;
const SHOWN_STATUSES = ['live', 'draft', 'soldOut'] as const satisfies readonly ShownStatus[];

export const productListQuerySchema = z.object({
  search: z.string().trim().max(80).default(''),
  audience: z.enum(AUDIENCES).optional(),
  status: z.enum(SHOWN_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export type ProductListQuery = z.infer<typeof productListQuerySchema>;

/** A hoodie with its colours, photos and stock, each in order. */
export const withColours = {
  colours: {
    orderBy: { position: 'asc' },
    include: { colour: true, photos: { orderBy: { position: 'asc' } }, variants: true },
  },
} as const satisfies Prisma.ProductInclude;

export type ProductWithColours = Prisma.ProductGetPayload<{ include: typeof withColours }>;

const inStock = { some: { variants: { some: { stock: { gt: 0 } } } } } satisfies Prisma.ProductColourListRelationFilter;
const nothingInStock = { none: { variants: { some: { stock: { gt: 0 } } } } } satisfies Prisma.ProductColourListRelationFilter;

/** "Sold out" isn't stored: it is an online hoodie without a single piece left. */
const statusFilters: Record<ShownStatus, Prisma.ProductWhereInput> = {
  draft: { status: 'draft' },
  live: { status: 'live', colours: inStock },
  soldOut: { status: 'live', colours: nothingInStock },
};

/** Until the transaction ends, other saves and deletions of this hoodie wait. Sales don't: they only touch the stock. */
export async function lockProduct(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id}::uuid FOR UPDATE`;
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
    const product = await this.prisma.product.findUnique({ where: { id }, include: withColours });
    if (!product) throw new NotFoundException();
    return this.toDetail(product);
  }

  async list({ search, audience, status, page }: ProductListQuery): Promise<ProductList> {
    const where: Prisma.ProductWhereInput = {
      ...(search ? { searchText: { contains: literal(searchable(search)) } } : {}),
      ...(audience ? { audience } : {}),
      ...(status ? statusFilters[status] : {}),
    };
    const total = await this.prisma.product.count({ where });
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const shown = Math.min(page, pages);
    const products = await this.prisma.product.findMany({
      where,
      include: withColours,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (shown - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });
    return { items: products.map((product) => this.toListItem(product)), total, page: shown, pages };
  }

  async remove(id: string): Promise<void> {
    const photoIds = await this.prisma.$transaction(async (tx) => {
      // Waits for a colleague's save to finish, as saves do for each other
      await lockProduct(tx, id);
      const photos = await tx.photo.findMany({ where: { productColour: { productId: id } }, select: { id: true } });
      const ids = photos.map((photo) => photo.id);
      await tx.photo.deleteMany({ where: { id: { in: ids } } });
      const { count } = await tx.product.deleteMany({ where: { id } });
      if (count === 0) throw new NotFoundException();
      return ids;
    });
    await this.photos.removeFiles(photoIds);
  }

  toDetail(product: ProductWithColours): ProductDetail {
    const { id, name, slug, priceMillimes, audience, status, line, lineSource, summary, description, fit, care, version, recentSaveIds } = product;
    return {
      id, name, slug, priceMillimes, audience, status, line, lineSource, summary, description, fit, care, version, recentSaveIds,
      sizes: SIZES.filter((size) => product.sizes.includes(size)),
      firstLiveAt: product.firstLiveAt?.toISOString() ?? null,
      colours: product.colours.map((entry) => ({
        colour: toColourRef(entry.colour),
        photos: entry.photos.map((photo) => this.photos.toDto(photo)),
        stock: Object.fromEntries(entry.variants.map((variant) => [variant.size, variant.stock])),
      })),
    };
  }

  private toListItem(product: ProductWithColours): ProductListItem {
    const stock = SIZES.filter((size) => product.sizes.includes(size)).flatMap((size) => this.sizeTotal(product, size) ?? []);
    const main = product.colours[0]?.photos[0];
    return {
      id: product.id,
      name: product.name,
      line: product.line,
      audience: product.audience,
      priceMillimes: product.priceMillimes,
      status: product.status === 'live' && stock.every((entry) => entry.total === 0) ? 'soldOut' : product.status,
      photo: main ? this.photos.toDto(main) : null,
      stock,
    };
  }

  /** The pieces of all colours together; one colour running low is enough to warn. */
  private sizeTotal(product: ProductWithColours, size: Size): ProductListItem['stock'][number] | null {
    const pieces = product.colours.flatMap((entry) => entry.variants.filter((variant) => variant.size === size).map((variant) => variant.stock));
    if (pieces.length === 0) return null;
    const total = pieces.reduce((sum, count) => sum + count, 0);
    const state = total === 0 ? 'out' : pieces.some((count) => stockState(count) !== 'ok') ? 'low' : 'ok';
    return { size, total, state };
  }
}
