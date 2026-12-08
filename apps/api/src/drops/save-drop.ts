import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { CreateDropInput, DropDetail, UpdateDropInput } from '@tunivibe/schemas';
import { remembered, runSave, type Tx } from '../common/saving.js';
import { searchable } from '../common/text.js';
import type { Drop, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { conflict, DropsService, leaveDrop, lockHoodies } from './drops.service.js';
import { lockDrop, noteReleaseAfter, noteReleaseBefore, onSale, stateOf } from './release.js';

type SaveInput = Omit<CreateDropInput, 'id'>;

const inDrop = { id: true, status: true, dropId: true, dropPosition: true, drop: { select: { name: true } } } as const satisfies Prisma.ProductSelect;
type Hoodie = Prisma.ProductGetPayload<{ select: typeof inDrop }>;

/**
 * Saves the whole page of a drop in one step: everything, or nothing. The rules are in
 * features/drops.md. The clock is read once, after the drop is locked: whether the drop is
 * out decides what the changes mean, so a page that believed otherwise is refused.
 */
@Injectable()
export class SaveDrop {
  constructor(
    private readonly prisma: PrismaService,
    private readonly drops: DropsService,
  ) {}

  create({ id, ...input }: CreateDropInput): Promise<DropDetail> {
    return runSave(this.prisma, async (tx) => {
      // A second creation with the same id, or the same name, waits here for the first one to finish
      const { count } = await tx.drop.createMany({ data: [{ id, name: input.name, nameKey: searchable(input.name) }], skipDuplicates: true });
      const before = await this.lock(tx, id);
      if (!before) throw conflict({ reason: 'taken' });
      if (!before.recentSaveIds.includes(input.saveId)) {
        if (count === 0) throw conflict({ reason: 'changed' });
        return this.write(tx, before, input, { believedOut: false, version: before.version });
      }
      return this.drops.read(tx, id, new Date());
    });
  }

  update(id: string, { version, out, ...input }: UpdateDropInput): Promise<DropDetail> {
    return runSave(this.prisma, async (tx) => {
      const before = await this.lock(tx, id);
      if (!before) throw new NotFoundException();
      if (before.recentSaveIds.includes(input.saveId)) return this.drops.read(tx, id, new Date());
      if (before.version !== version) throw conflict({ reason: 'changed' });
      return this.write(tx, before, input, { believedOut: out, version: version + 1 });
    });
  }

  private async lock(tx: Tx, id: string): Promise<Drop | null> {
    await lockDrop(tx, id);
    return tx.drop.findUnique({ where: { id } });
  }

  private async write(tx: Tx, before: Drop, input: SaveInput, { believedOut, version }: { believedOut: boolean; version: number }): Promise<DropDetail> {
    const { id } = before;
    const now = new Date();
    await lockHoodies(tx, id, input.productIds);
    const hoodies = await tx.product.findMany({ where: { OR: [{ dropId: id }, { id: { in: input.productIds } }] }, select: inDrop });
    const isOut = await noteReleaseBefore(tx, id, now);

    if (isOut !== believedOut) throw conflict({ reason: 'out' });
    refuseDate(before, input, isOut, now);
    const wanted = wantedHoodies(id, hoodies, input);
    await this.refuseTaken(tx, id, input);
    if (!isOut) await this.refuseHiding(tx, wanted, input, now);

    await leaveDrop(tx, hoodies.filter((hoodie) => hoodie.dropId === id && !wanted.includes(hoodie)).map((hoodie) => hoodie.id), isOut);
    for (const [dropPosition, hoodie] of wanted.entries()) {
      if (hoodie.dropId === id && hoodie.dropPosition === dropPosition) continue;
      await tx.product.update({ where: { id: hoodie.id }, data: { dropId: id, dropPosition } });
    }
    const { name, introFr, introEn, releaseAt, announced, saveId } = input;
    await tx.drop.update({
      where: { id },
      data: {
        name, introFr, introEn, releaseAt, announced, version,
        nameKey: searchable(name),
        recentSaveIds: remembered(before.recentSaveIds, saveId),
      },
    });
    await noteReleaseAfter(tx, id, now);
    return this.drops.read(tx, id, now);
  }

  /** Two drops choosing the same name or minute at once: the second save runs again, and finds the first here. */
  private async refuseTaken(tx: Tx, id: string, { name, releaseAt }: SaveInput): Promise<void> {
    const others = { id: { not: id } };
    if (await tx.drop.findFirst({ where: { ...others, nameKey: searchable(name) }, select: { id: true } })) throw conflict({ reason: 'taken' });
    if (releaseAt === null) return;
    const same = await tx.drop.findFirst({ where: { ...others, releaseAt }, select: { name: true } });
    if (same) throw conflict({ reason: 'sameTime', drop: same.name });
  }

  /** A hoodie on sale disappears from the store when it joins a drop that isn't out: someone must have agreed to it. */
  private async refuseHiding(tx: Tx, wanted: Hoodie[], { releaseAt, hides }: SaveInput, now: Date): Promise<void> {
    const online = wanted.filter((hoodie) => hoodie.status === 'live').length;
    const after = { releaseAt: releaseAt === null ? null : new Date(releaseAt), releasedAt: null, _count: { products: online } };
    if (stateOf(after, now) === 'out') return;
    const ids = wanted.map((hoodie) => hoodie.id);
    const sold = new Set((await tx.product.findMany({ where: { id: { in: ids }, ...onSale(now) }, select: { id: true } })).map((hoodie) => hoodie.id));
    const hidden = ids.filter((id) => sold.has(id) && !hides.includes(id));
    if (hidden.length) throw conflict({ reason: 'onSale', productIds: hidden });
  }
}

/** A new date must be in the future; one that has passed may stay while other things are saved. Once out, it is fixed. */
function refuseDate(before: Drop, { releaseAt }: SaveInput, isOut: boolean, now: Date): void {
  if ((before.releaseAt?.getTime() ?? null) === (releaseAt === null ? null : new Date(releaseAt).getTime())) return;
  if (isOut) throw new BadRequestException('The drop is out: its date is fixed');
  if (releaseAt !== null && new Date(releaseAt) <= now) {
    // The same shape as ZodValidationPipe: the page shows the message at the date
    throw new BadRequestException({ message: 'Invalid input', issues: [{ path: 'releaseAt', message: 'Choisis une date à venir.' }] });
  }
}

/** The hoodies of the page, in its order. Some may have been deleted, or put in another drop, since it was opened. */
function wantedHoodies(dropId: string, hoodies: Hoodie[], { productIds }: SaveInput): Hoodie[] {
  const found = new Map(hoodies.map((hoodie) => [hoodie.id, hoodie]));
  const missing = productIds.filter((id) => !found.has(id));
  if (missing.length) throw conflict({ reason: 'missing', productIds: missing });
  const wanted = productIds.map((id) => found.get(id)!);
  const elsewhere = wanted.filter((hoodie) => hoodie.drop && hoodie.dropId !== dropId).map((hoodie) => ({ id: hoodie.id, drop: hoodie.drop!.name }));
  if (elsewhere.length) throw conflict({ reason: 'elsewhere', hoodies: elsewhere });
  return wanted;
}
