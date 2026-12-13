import { GOVERNORATES } from '@tunivibe/schemas';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

/** Empties every table between tests, children first; Réglages go back to what the migration leaves. */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  // Orders first: a hoodie somebody ordered can't be deleted
  await prisma.orderEvent.deleteMany();
  await prisma.orderLine.deleteMany();
  await prisma.order.deleteMany();
  await prisma.$executeRawUnsafe('ALTER SEQUENCE "Order_number_seq" RESTART WITH 1001');
  await prisma.deliveryCompany.deleteMany();
  await prisma.deliveryArea.deleteMany();
  await prisma.deliveryArea.create({
    data: { position: 0, name: 'Toute la Tunisie', governorates: GOVERNORATES.map((one) => one.key), daysFrom: 2, daysTo: 4 },
  });
  await prisma.storeSettings.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: { contactEmail: null, contactPhone: null, instagram: null, freeDeliveryFromMillimes: null, returnDays: null },
  });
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
