import type { PrismaService } from '../../src/prisma/prisma.service.js';

/** Empties every table between tests, children first. */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.bagLine.deleteMany();
  await prisma.bag.deleteMany();
  await prisma.photo.deleteMany();
  await prisma.product.deleteMany();
  await prisma.drop.deleteMany();
  await prisma.colour.deleteMany();
  await prisma.passwordLink.deleteMany();
  await prisma.teamSession.deleteMany();
  await prisma.signInThrottle.deleteMany();
  await prisma.teamMember.deleteMany();
}
