import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { isForeignKeyViolation, isUniqueViolation, isWriteConflict } from './prisma-errors.js';

/** What saving a hoodie and saving a drop have in common (features/hoodies.md, "Saving, precisely"). */

export type Tx = Prisma.TransactionClient;

/** How many saves a record remembers, to recognise one that arrives twice. */
const REMEMBERED_SAVES = 10;
const MAX_TRIES = 10;

export const remembered = (saveIds: string[], saveId: string): string[] => [...saveIds, saveId].slice(-REMEMBERED_SAVES);

/** Thrown inside a save to undo it and start again: what it had read before locking has changed. */
export class RunAgain extends Error {}

/**
 * Runs a save in one transaction: everything, or nothing. It runs again when it only met
 * another one at the same moment (a name or an address just taken, two saves waiting for each other).
 */
export async function runSave<T>(prisma: PrismaService, save: (tx: Tx) => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await prisma.$transaction(save, { maxWait: 10_000, timeout: 20_000 });
    } catch (error) {
      const passing = error instanceof RunAgain || isUniqueViolation(error) || isWriteConflict(error) || isForeignKeyViolation(error);
      if (!passing || tries === MAX_TRIES) throw error;
    }
  }
}
