import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { CreateProductInput, ProductDetail, SaveConflict, Size, StockChange, UpdateProductInput } from '@tunivibe/schemas';
import { isForeignKeyViolation, isUniqueViolation, isWriteConflict } from '../common/prisma-errors.js';
import { searchable, slugify } from '../common/text.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PhotosService } from '../photos/photos.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProductsService, withColours, type ProductWithColours } from './products.service.js';

type Tx = Prisma.TransactionClient;
type SaveInput = Omit<CreateProductInput, 'id'>;

/** How many saves a hoodie remembers, to recognise one that arrives twice. */
const REMEMBERED_SAVES = 10;
const MAX_TRIES = 10;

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

  /** Runs the save again when it only met another one at the same moment (an address just taken, a deadlock). */
  private async run(save: (tx: Tx) => Promise<{ product: ProductWithColours; removedPhotos: string[] }>): Promise<ProductDetail> {
    for (let tries = 1; ; tries++) {
      try {
        const { product, removedPhotos } = await this.prisma.$transaction(save, { maxWait: 10_000, timeout: 20_000 });
        await this.photos.removeFiles(removedPhotos);
        return this.products.toDetail(product);
      } catch (error) {
        const passing = isUniqueViolation(error) || isWriteConflict(error) || isForeignKeyViolation(error);
        if (!passing || tries === MAX_TRIES) throw error;
      }
    }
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

  /** Other saves of this hoodie wait until this one is finished. Sales don't: they only touch the stock. */
  private async lock(tx: Tx, id: string): Promise<ProductWithColours> {
    await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const product = await tx.product.findUnique({ where: { id }, include: withColours });
    if (!product) throw new NotFoundException();
    return product;
  }

  /** A photo forgotten after 24 hours, one of another hoodie, or a colour removed from the list. */
  private async refuseMissing(tx: Tx, before: ProductWithColours, { colours }: SaveInput): Promise<void> {
    const colourIds = colours.map((entry) => entry.colourId);
    const photoIds = colours.flatMap((entry) => entry.photoIds);
    const knownColours = await tx.colour.findMany({ where: { id: { in: colourIds } }, select: { id: true } });
    const usablePhotos = await tx.photo.findMany({ where: { id: { in: photoIds }, ...usableBy(before.id) }, select: { id: true } });
    const missing = (wanted: string[], found: { id: string }[]) => wanted.filter((id) => !found.some((row) => row.id === id));
    const body = { photoIds: missing(photoIds, usablePhotos), colourIds: missing(colourIds, knownColours) };
    if (body.photoIds.length || body.colourIds.length) throw conflict({ reason: 'missing', ...body });
  }

  private async write(tx: Tx, before: ProductWithColours, input: SaveInput, version: number) {
    refuseMovedStock(before, input);

    const { id } = before;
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
        recentSaveIds: [...before.recentSaveIds, saveId].slice(-REMEMBERED_SAVES),
        ...(firstTimeOnline ? { slug: await this.freeSlug(tx, input.name), firstLiveAt: new Date() } : {}),
      },
    });
    return { product: await tx.product.findUniqueOrThrow({ where: { id }, include: withColours }), removedPhotos };
  }

  /** Keeps the rows of the colours that stay, so their stock and photos stay too. Returns each colour's row. */
  private async writeColours(tx: Tx, { id: productId }: ProductWithColours, { colours }: SaveInput): Promise<Map<string, string>> {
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
  private async writeStock(tx: Tx, before: ProductWithColours, { colours, sizes, stock }: SaveInput, places: Map<string, string>): Promise<void> {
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
  private async writePhotos(tx: Tx, before: ProductWithColours, { colours }: SaveInput, places: Map<string, string>): Promise<string[]> {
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

function currentStock(product: ProductWithColours): Map<string, { colourId: string; size: Size; stock: number }> {
  return new Map(
    product.colours.flatMap(({ colourId, variants }) =>
      variants.map(({ size, stock }) => [numberKey(colourId, size), { colourId, size, stock }] as const),
    ),
  );
}

/** Refuses numbers that moved since the page was opened, and the removal of numbers the page didn't know about. */
function refuseMovedStock(before: ProductWithColours, { colours, sizes, stock }: SaveInput): void {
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
function sameContent(before: ProductWithColours, input: SaveInput): boolean {
  const content = (source: ProductWithColours | SaveInput, colours: { colourId: string; photoIds: string[] }[]) =>
    JSON.stringify([
      source.name, source.priceMillimes, source.audience, source.status, source.line, source.lineSource,
      source.summary, source.description, source.fit, source.care, source.sizes, colours,
    ]);
  const stored = before.colours.map(({ colourId, photos }) => ({ colourId, photoIds: photos.map((photo) => photo.id) }));
  return content(before, stored) === content(input, input.colours.map(({ colourId, photoIds }) => ({ colourId, photoIds })));
}
