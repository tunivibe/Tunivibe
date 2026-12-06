import type { PrismaService } from '../../src/prisma/prisma.service.js';

/** Empties the sign-in tables between tests. */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.passwordLink.deleteMany();
  await prisma.teamSession.deleteMany();
  await prisma.signInThrottle.deleteMany();
  await prisma.teamMember.deleteMany();
}
