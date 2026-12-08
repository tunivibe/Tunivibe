import { randomUUID } from 'node:crypto';
import type { ProductDetail, Size, UpdateProductInput } from '@tunivibe/schemas';
import { searchable } from '../../src/common/text.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

/** The shared colour with this French name, added if needed. */
export async function colour(prisma: PrismaService, nameFr: string): Promise<string> {
  const { id } = await prisma.colour.upsert({
    where: { nameKey: searchable(nameFr) },
    create: { nameFr, nameEn: nameFr, nameKey: searchable(nameFr), hex: '#0B0B0B' },
    update: {},
  });
  return id;
}

interface ColourStock {
  name: string;
  stock: Partial<Record<Size, number>>;
  /** Photo rows, without files */
  photos?: number;
}

/** A hoodie written straight into the database. */
export async function makeProduct(
  prisma: PrismaService,
  { colours = [], ...data }: Partial<Omit<Prisma.ProductUncheckedCreateInput, 'colours'>> & { colours?: ColourStock[] } = {},
): Promise<string> {
  const id = randomUUID();
  const name = data.name ?? 'Test';
  await prisma.product.create({
    data: { id, sizes: ['s', 'm', 'l', 'xl'], searchText: searchable(`${name} ${data.line ?? ''}`), ...data, name },
  });
  for (const [position, entry] of colours.entries()) {
    await prisma.productColour.create({
      data: {
        productId: id,
        colourId: await colour(prisma, entry.name),
        position,
        variants: { create: Object.entries(entry.stock).map(([size, stock]) => ({ size: size as Size, stock })) },
        photos: { create: Array.from({ length: entry.photos ?? 0 }, (_, place) => ({ id: randomUUID(), position: place, width: 1200, height: 1600 })) },
      },
    });
  }
  return id;
}

/** What the hoodie's page sends when nothing but these fields changed. */
export const updateBody = (detail: ProductDetail, overrides: Partial<UpdateProductInput> = {}): UpdateProductInput => ({
  saveId: randomUUID(), version: detail.version, stock: [],
  name: detail.name, priceMillimes: detail.priceMillimes, audience: detail.audience, status: detail.status,
  line: detail.line, lineSource: detail.lineSource, summary: detail.summary, description: detail.description,
  fit: detail.fit, care: detail.care, sizes: detail.sizes,
  colours: detail.colours.map((entry) => ({ colourId: entry.colour.id, photoIds: entry.photos.map((one) => one.id) })),
  ...overrides,
});
