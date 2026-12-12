import { randomUUID } from 'node:crypto';
import { searchable } from '../../src/common/text.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

const start = Math.floor(Date.now() / 60_000);

/**
 * The whole minute this many minutes from now (negative: in the past). The same all along a test file.
 * A file can start just before a minute ends, so `minutes(1)` may pass while it runs: for a drop still to
 * come by the API's own clock, use 5 (the minute itself is tested with an explicit `now`, in release.e2e-spec).
 */
export function minutes(count: number): Date {
  return new Date((start + count) * 60_000);
}

/** A drop written straight into the database, with these hoodies in order. */
export async function makeDrop(
  prisma: PrismaService,
  { hoodies = [], ...data }: Partial<Omit<Prisma.DropUncheckedCreateInput, 'products'>> & { hoodies?: string[] } = {},
): Promise<string> {
  const id = data.id ?? randomUUID();
  const name = data.name ?? `Drop ${id}`;
  await prisma.drop.create({ data: { ...data, id, name, nameKey: searchable(name) } });
  for (const [dropPosition, productId] of hoodies.entries()) {
    await prisma.product.update({ where: { id: productId }, data: { dropId: id, dropPosition } });
  }
  return id;
}
