import { Prisma } from '../generated/prisma/client.js';

/** P2002: another row already has this unique value. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** P2003: another row still points to this one. */
export const isForeignKeyViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003';

/** P2025: the row to change doesn't exist. */
export const isNotFound = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';

/**
 * Two transactions got in each other's way (they waited for each other, for example),
 * and this one was undone. P2034, or P2010 when it was noticed by a raw query, such as a lock.
 */
export function isWriteConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code === 'P2034') return true;
  const { driverAdapterError } = (error.meta ?? {}) as { driverAdapterError?: { cause?: { kind?: string } } };
  return error.code === 'P2010' && driverAdapterError?.cause?.kind === 'TransactionWriteConflict';
}
