import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { IN_PROGRESS, type CreateProductInput, type ProductDetail, type SaveConflict, type Size, type StockChange, type UpdateProductInput } from '@tunivibe/schemas';
import { remembered, runSave, type Tx } from '../common/saving.js';
import { searchable, slugify } from '../common/text.js';
import { noteHoodieAfter, noteReleaseBefore } from '../drops/release.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lockProduct, ProductsService, wholeProduct, type WholeProduct } from './products.service.js';

type SaveInput = Omit<CreateProductInput, 'id'>;

const conflict = (body: SaveConflict) => new ConflictException(body);
const numberKey = (colourId: string, size: Size) => `${colourId} ${size}`;

/**
 * Saves the whole hoodie page in one step: everything, or nothing. The rules are
 * in features/hoodies.md ("Saving, precisely"): a version notices two people
 * editing, each stock number is written only if it is still what the page showed,
 * and the same save received twice is applied once.
 */
@Injectable()
export class SaveProduct {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly photos: PhotosService,
  ) {}

  create({ id, ...input }: CreateProductInput): Promise<ProductDetail> {
    return this.run((tx) => this.createIn(tx, id, input));
  }

  update(id: string, { version, ...input }: UpdateProductInput): Promise<ProductDetail> {
    return this.run((tx) => this.updateIn(tx, id, version, input));
  }

  private async run(save: (tx: Tx) => Promise<{ product: WholeProduct; removedPhotos: string[] }>): Promise<ProductDetail> {
    const { product, removedPhotos } = await runSave(this.prisma, save);
    await this.photos.removeFiles(removedPhotos);
    return this.products.detailOf(product);
  }

  private async createIn(tx: Tx, id: string, input: SaveInput) {
    // A second creation with the same id waits here for the first one to finish, then adds nothing
    const { count } = await tx.product.createMany({ data: [{ id, name: input.name }], skipDuplicates: true });
    const before = await this.lock(tx, id);
    if (before.recentSaveIds.includes(input.saveId)) return { product: before, removedPhotos: [] };
    if (count === 0) throw conflict({ reason: 'changed' });
    await this.refuseMissing(tx, before, input);
    return this.write(tx, before, input, before.version);
  }

  private async updateIn(tx: Tx, id: string, version: number, input: SaveInput) {
    const before = await this.lock(tx, id);
    if (before.recentSaveIds.includes(input.saveId)) return { product: before, removedPhotos: [] };
    await this.refuseMissing(tx, before, input);
    if (before.version !== version) throw conflict({ reason: 'changed' });
    return this.write(tx, before, input, sameContent(before, input) ? version : version + 1);
  }

  private async lock(tx: Tx, id: string): Promise<WholeProduct> {
    await lockProduct(tx, id);
    const product = await tx.product.findUnique({ where: { id }, include: wholeProduct });
    if (!product) throw new NotFoundException();
    return product;
  }

  /** A photo forgotten after 24 hours, one of another hoodie, or a colour removed from the list. */
  private async refuseMissing(tx: Tx, before: WholeProduct, { colours }: SaveInput): Promise<void> {
    const colourIds = colours.map((entry) => entry.colourId);
    const photoIds = colours.flatMap((entry) => entry.photoIds);
    const knownColours = await tx.colour.findMany({ where: { id: { in: colourIds } }, select: { id: true } });
    const usablePhotos = await tx.photo.findMany({ where: { id: { in: photoIds }, ...usableBy(before.id) }, select: { id: true } });
    const missing = (wanted: string[], found: { id: string }[]) => wanted.filter((id) => !found.some((row) => row.id === id));
    const body = { photoIds: missing(photoIds, usablePhotos), colourIds: missing(colourIds, knownColours) };
    if (body.photoIds.length || body.colourIds.length) throw conflict({ reason: 'missing', ...body });
  }

  private async write(tx: Tx, before: WholeProduct, input: SaveInput, version: number) {
    refuseMovedStock(before, input);
    await refuseRemovingOrdered(tx, before, input);

    const { id, dropId } = before;
    const now = new Date();
    if (dropId) await noteReleaseBefore(tx, dropId, now);
    const places = await this.writeColours(tx, before, input);
    await this.writeStock(tx, before, input, places);
    const removedPhotos = await this.writePhotos(tx, before, input, places);
    await tx.productColour.deleteMany({ where: { productId: id, colourId: { notIn: input.colours.map((entry) => entry.colourId) } } });

    const { saveId, stock: _stock, colours: _colours, ...content } = input;
    const firstTimeOnline = input.status === 'live' && before.slug === null;
    await tx.product.update({
      where: { id },
      data: {
        ...content,
        version,
        searchText: searchable(`${input.name} ${input.line ?? ''}`),
        recentSaveIds: remembered(before.recentSaveIds, saveId),
        ...(firstTimeOnline ? { slug: await this.freeSlug(tx, input.name) } : {}),
      },
    });
    await noteHoodieAfter(tx, before, now);
    return { product: await tx.product.findUniqueOrThrow({ where: { id }, include: wholeProduct }), removedPhotos };
  }

  /** Keeps the rows of the colours that stay, so their stock and photos stay too. Returns each colour's row. */
  private async writeColours(tx: Tx, { id: productId }: WholeProduct, { colours }: SaveInput): Promise<Map<string, string>> {
    const places = new Map<string, string>();
    for (const [position, { colourId }] of colours.entries()) {
      const row = await tx.productColour.upsert({
        where: { productId_colourId: { productId, colourId } },
        create: { productId, colourId, position },
        update: { position },
      });
      places.set(colourId, row.id);
    }
    return places;
  }

  /** Each number is written only if it is still what the page showed: a sale may happen at this very moment. */
  private async writeStock(tx: Tx, before: WholeProduct, { colours, sizes, stock }: SaveInput, places: Map<string, string>): Promise<void> {
    const rows = new Map(before.colours.map((entry) => [entry.colourId, entry.id]));
    for (const { colourId, size, was, now } of stock) {
      if (was === null) continue;
      const where = { productColourId: rows.get(colourId)!, size, stock: was };
      const { count } = now === null ? await tx.variant.deleteMany({ where }) : await tx.variant.updateMany({ where, data: { stock: now } });
      if (count === 0) {
        const moved = await tx.variant.findUnique({ where: { productColourId_size: { productColourId: where.productColourId, size } } });
        throw conflict({ reason: 'stock', current: [{ colourId, size, stock: moved?.stock ?? null }] });
      }
    }

    const typed = new Map(stock.map((change) => [numberKey(change.colourId, change.size), change.now]));
    const known = currentStock(before);
    const added = colours.flatMap(({ colourId }) =>
      sizes
        .filter((size) => !known.has(numberKey(colourId, size)))
        .map((size) => ({ productColourId: places.get(colourId)!, size, stock: typed.get(numberKey(colourId, size)) ?? 0 })),
    );
    await tx.variant.createMany({ data: added });
  }

  /** Attaches the photos in their order, and returns the ids of those that were removed. */
  private async writePhotos(tx: Tx, before: WholeProduct, { colours }: SaveInput, places: Map<string, string>): Promise<string[]> {
    for (const { colourId, photoIds } of colours) {
      for (const [position, id] of photoIds.entries()) {
        const { count } = await tx.photo.updateMany({ where: { id, ...usableBy(before.id) }, data: { productColourId: places.get(colourId)!, position } });
        if (count === 0) throw conflict({ reason: 'missing', photoIds: [id], colourIds: [] });
      }
    }
    const kept = new Set(colours.flatMap((entry) => entry.photoIds));
    const removed = before.colours.flatMap((entry) => entry.photos.map((photo) => photo.id)).filter((id) => !kept.has(id));
    await tx.photo.deleteMany({ where: { id: { in: removed } } });
    return removed;
  }

  /** "nuit", or "nuit-2" when it is taken. Two hoodies choosing it at once: the second save runs again. */
  private async freeSlug(tx: Tx, name: string): Promise<string> {
    const slug = slugify(name);
    const taken = await tx.product.findMany({ where: { slug: { startsWith: slug } }, select: { slug: true } });
    const isTaken = (candidate: string) => taken.some((row) => row.slug === candidate);
    if (!isTaken(slug)) return slug;
    let suffix = 2;
    while (isTaken(`${slug}-${suffix}`)) suffix++;
    return `${slug}-${suffix}`;
  }
}

/** A photo can be used if no hoodie has it yet, or if it is already this one's. */
const usableBy = (productId: string): Prisma.PhotoWhereInput => ({
  OR: [{ productColourId: null }, { productColour: { productId } }],
});

function currentStock(product: WholeProduct): Map<string, { colourId: string; size: Size; stock: number }> {
  return new Map(
    product.colours.flatMap(({ colourId, variants }) =>
      variants.map(({ size, stock }) => [numberKey(colourId, size), { colourId, size, stock }] as const),
    ),
  );
}

/** A colour or a size an order in progress has can't be removed: cancelling or a return must find it (features/orders.md). */
async function refuseRemovingOrdered(tx: Tx, before: WholeProduct, { colours, sizes }: SaveInput): Promise<void> {
  const keptColours = new Set(colours.map((entry) => entry.colourId));
  const removed = before.colours.flatMap((entry) =>
    entry.variants
      .filter((variant) => !keptColours.has(entry.colourId) || !sizes.includes(variant.size))
      .map((variant) => ({ id: variant.id, colourId: entry.colourId, size: variant.size, wholeColour: !keptColours.has(entry.colourId) })),
  );
  if (!removed.length) return;
  const ordered = new Set(
    (await tx.orderLine.findMany({ where: { variantId: { in: removed.map((variant) => variant.id) }, order: { status: { in: IN_PROGRESS } } }, select: { variantId: true } })).map(
      (line) => line.variantId,
    ),
  );
  const blocking = removed.filter((variant) => ordered.has(variant.id));
  if (!blocking.length) return;
  throw conflict({
    reason: 'ordersInProgress',
    colourIds: [...new Set(blocking.filter((variant) => variant.wholeColour).map((variant) => variant.colourId))],
    sizes: [...new Set(blocking.filter((variant) => !variant.wholeColour).map((variant) => variant.size))],
  });
}

/** Refuses numbers that moved since the page was opened, and the removal of numbers the page didn't know about. */
function refuseMovedStock(before: WholeProduct, { colours, sizes, stock }: SaveInput): void {
  const known = currentStock(before);
  const wanted = new Set(colours.flatMap(({ colourId }) => sizes.map((size) => numberKey(colourId, size))));
  const listed = new Set(stock.map((change) => numberKey(change.colourId, change.size)));

  const moved = (change: StockChange) => (known.get(numberKey(change.colourId, change.size))?.stock ?? null) !== change.was;
  const current = [
    ...stock.filter(moved).map(({ colourId, size }) => ({ colourId, size, stock: known.get(numberKey(colourId, size))?.stock ?? null })),
    ...[...known].filter(([key]) => !wanted.has(key) && !listed.has(key)).map(([, entry]) => entry),
  ];
  if (current.length) throw conflict({ reason: 'stock', current });

  const contradicts = stock.some((change) => wanted.has(numberKey(change.colourId, change.size)) === (change.now === null));
  if (contradicts) throw new BadRequestException('The stock changes do not match the colours and sizes');
}

/** Whether a save changes nothing but stock numbers. */
function sameContent(before: WholeProduct, input: SaveInput): boolean {
  const content = (source: WholeProduct | SaveInput, colours: { colourId: string; photoIds: string[] }[]) =>
    JSON.stringify([
      source.name, source.priceMillimes, source.audience, source.status, source.line, source.lineSource,
      source.summary, source.description, source.fit, source.care, source.sizes, colours,
    ]);
  const stored = before.colours.map(({ colourId, photos }) => ({ colourId, photoIds: photos.map((photo) => photo.id) }));
  return content(before, stored) === content(input, input.colours.map(({ colourId, photoIds }) => ({ colourId, photoIds })));
}
