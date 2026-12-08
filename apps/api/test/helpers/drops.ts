import { randomUUID } from 'node:crypto';
import { searchable } from '../../src/common/text.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

/** The whole minute this many minutes from now (negative: in the past). */
export function minutes(count: number): Date {
  return new Date((Math.floor(Date.now() / 60_000) + count) * 60_000);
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
