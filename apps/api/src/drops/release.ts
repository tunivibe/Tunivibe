import type { DropStatus, ProductDropState } from '@tunivibe/schemas';
import type { Tx } from '../common/saving.js';
import type { Drop, Prisma } from '../generated/prisma/client.js';

/**
 * The one place that says whether a drop is out and which hoodies are on sale at a
 * given moment (features/drops.md). Nothing runs at the release: it is worked out from
 * the clock each time. A drop is out once its time has passed and one of its hoodies
 * is online, and it then stays out for good.
 */

/** Included with a drop, it counts the hoodies that are online. */
export const withOnline = { _count: { select: { products: { where: { status: 'live' } } } } } as const satisfies Prisma.DropInclude;

export type DropMoments = Pick<Drop, 'releaseAt' | 'releasedAt'> & { _count: { products: number } };

export const isOut = (now: Date): Prisma.DropWhereInput => ({
  OR: [{ releasedAt: { not: null } }, { releaseAt: { lte: now }, products: { some: { status: 'live' } } }],
});

/** Written out rather than "NOT isOut": in SQL an empty date is neither before nor after now, and the drop would be in neither. */
export const isNotOut = (now: Date): Prisma.DropWhereInput => ({
  releasedAt: null,
  OR: [{ releaseAt: null }, { releaseAt: { gt: now } }, { products: { none: { status: 'live' } } }],
});

/** What customers can see and buy. The store must use this, never the hoodie's own status. */
export const onSale = (now: Date): Prisma.ProductWhereInput => ({
  status: 'live',
  OR: [{ dropId: null }, { drop: isOut(now) }],
});

/** When the drop came out: the moment written down, or the planned one until then. Null while it isn't out. */
export function outSince(drop: DropMoments, now: Date): Date | null {
  if (drop.releasedAt) return drop.releasedAt;
  return drop.releaseAt && drop.releaseAt <= now && drop._count.products > 0 ? drop.releaseAt : null;
}

/** When customers could first see a hoodie. Until something in its drop is saved, the release isn't written down on it. */
export function firstSeen(hoodie: { status: string; firstLiveAt: Date | null; drop: DropMoments | null }, now: Date): Date | null {
  if (hoodie.firstLiveAt || hoodie.status !== 'live' || !hoodie.drop) return hoodie.firstLiveAt;
  return outSince(hoodie.drop, now);
}

/** "planned" also without a date; "waiting" when its time has passed with nothing online. */
export function stateOf(drop: DropMoments, now: Date): ProductDropState {
  if (outSince(drop, now)) return 'out';
  return drop.releaseAt && drop.releaseAt <= now ? 'waiting' : 'planned';
}

/** The status of every drop. The one the store shows is the last that came out and still has a hoodie online. */
export function statusesOf(drops: (DropMoments & { id: string })[], now: Date): Map<string, DropStatus> {
  const [shown] = drops
    .flatMap((drop) => {
      const since = outSince(drop, now);
      return since && drop._count.products > 0 ? [{ id: drop.id, since: since.getTime() }] : [];
    })
    .sort((a, b) => b.since - a.since);

  const statusOf = (drop: DropMoments & { id: string }): DropStatus => {
    const state = stateOf(drop, now);
    if (state === 'out') return drop.id === shown?.id ? 'live' : 'ended';
    return drop.releaseAt ? state : 'undated';
  };
  return new Map(drops.map((drop) => [drop.id, statusOf(drop)]));
}

/** Until the transaction ends, other changes of this drop and of its hoodies wait. Always lock the drop before its hoodies. */
export async function lockDrop(tx: Tx, id: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "Drop" WHERE "id" = ${id}::uuid FOR UPDATE`;
}

/**
 * The release, written down. Every change of a drop or of one of its hoodies calls this
 * under the drop's lock, before changing anything: if the drop came out while nobody
 * touched it, it did so at its planned time. Returns whether it is out.
 */
export async function noteReleaseBefore(tx: Tx, dropId: string, now: Date): Promise<boolean> {
  const drop = await tx.drop.findUniqueOrThrow({ where: { id: dropId }, include: withOnline });
  const since = outSince(drop, now);
  if (since && !drop.releasedAt) await noteRelease(tx, dropId, since);
  return since !== null;
}

/** And this after the change: if the drop has just come out, it did so now. Hoodies that joined one already out are dated too. */
export async function noteReleaseAfter(tx: Tx, dropId: string, now: Date): Promise<void> {
  const drop = await tx.drop.findUniqueOrThrow({ where: { id: dropId }, include: withOnline });
  if (drop.releasedAt) await dateHoodies(tx, dropId, now);
  else if (outSince(drop, now)) await noteRelease(tx, dropId, now);
}

/** The same after a change of one hoodie, which may have no drop: online, it is then on sale at once. */
export async function noteHoodieAfter(tx: Tx, { id, dropId }: { id: string; dropId: string | null }, now: Date): Promise<void> {
  if (dropId) await noteReleaseAfter(tx, dropId, now);
  else await tx.product.updateMany({ where: { id, status: 'live', firstLiveAt: null }, data: { firstLiveAt: now } });
}

async function noteRelease(tx: Tx, dropId: string, releasedAt: Date): Promise<void> {
  await tx.drop.update({ where: { id: dropId }, data: { releasedAt } });
  await dateHoodies(tx, dropId, releasedAt);
}

async function dateHoodies(tx: Tx, dropId: string, firstLiveAt: Date): Promise<void> {
  await tx.product.updateMany({ where: { dropId, status: 'live', firstLiveAt: null }, data: { firstLiveAt } });
}
