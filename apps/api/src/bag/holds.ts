import { BAG_LIMITS } from '@tunivibe/schemas';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * Holds end by the clock (features/bag.md, D-030): a line is held while its `heldUntil` is later
 * than now, so nothing has to run for a hold to end, and the stock numbers never change.
 */

const MINUTE = 60_000;

/** When a hold made now ends: 15 minutes later, but never past 30 minutes after the first hold; null once those are past. */
export function heldUntilAfterHold(now: Date, firstHeldAt: Date | null): Date | null {
  const end = now.getTime() + BAG_LIMITS.holdMinutes * MINUTE;
  if (!firstHeldAt) return new Date(end);
  const last = firstHeldAt.getTime() + BAG_LIMITS.maxHeldMinutes * MINUTE;
  return last > now.getTime() ? new Date(Math.min(end, last)) : null;
}

export const isHeld = (line: { heldUntil: Date | null }, now: Date): boolean => line.heldUntil !== null && line.heldUntil > now;

/** The pieces held per size (variant id), in every bag but `exceptBagId`. */
export async function heldPieces(
  prisma: { bagLine: Pick<Prisma.TransactionClient['bagLine'], 'groupBy'> },
  now: Date,
  variantIds?: string[],
  exceptBagId?: string,
): Promise<Map<string, number>> {
  const rows = await prisma.bagLine.groupBy({
    by: ['variantId'],
    where: {
      heldUntil: { gt: now },
      ...(variantIds ? { variantId: { in: variantIds } } : {}),
      ...(exceptBagId ? { bagId: { not: exceptBagId } } : {}),
    },
    _sum: { quantity: true },
  });
  return new Map(rows.map((row) => [row.variantId, row._sum.quantity ?? 0]));
}
