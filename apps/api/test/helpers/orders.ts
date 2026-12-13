import { randomUUID } from 'node:crypto';
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { makeProduct } from './products.js';

/** A hoodie with stock to order: `stock` pieces of M in black. */
export async function orderableHoodie(prisma: PrismaService, name = 'Nuit', stock = 5): Promise<{ productId: string; variantId: string }> {
  const productId = await makeProduct(prisma, {
    name,
    status: 'live',
    slug: `${name.toLowerCase().replace(/\W+/g, '-')}-${randomUUID().slice(0, 6)}`,
    priceMillimes: 89_000,
    colours: [{ name: 'Noir', stock: { m: stock }, photos: 1 }],
  });
  const variant = await prisma.variant.findFirstOrThrow({ where: { productColour: { productId } } });
  return { productId, variantId: variant.id };
}

/** An order written straight into the database, one line of `quantity` pieces of the hoodie given. */
export async function makeOrder(
  prisma: PrismaService,
  hoodie: { productId: string; variantId: string },
  { quantity = 1, ...data }: Partial<Prisma.OrderUncheckedCreateInput> & { quantity?: number } = {},
): Promise<{ id: string; number: number }> {
  return prisma.order.create({
    data: {
      key: randomUUID(),
      locale: 'fr',
      email: 'ali@exemple.tn',
      phone: '22345678',
      firstName: 'Ali',
      lastName: 'Ben Salah',
      address: '12 rue de Marseille',
      city: 'Tunis',
      governorate: 'tunis',
      postalCode: '1000',
      subtotalMillimes: 89_000 * quantity,
      deliveryMillimes: 8_000,
      totalMillimes: 89_000 * quantity + 8_000,
      deliveryAreaName: 'Toute la Tunisie',
      deliveryDaysFrom: 2,
      deliveryDaysTo: 4,
      ...data,
      lines: {
        create: [
          { variantId: hoodie.variantId, productId: hoodie.productId, slug: 'nuit', name: 'Nuit', line: 'Ma phrase', colourKey: 'noir', colourNameFr: 'Noir', colourNameEn: 'Black', size: 'm', quantity, priceMillimes: 89_000 },
        ],
      },
      events: { create: { type: 'placed' } },
    },
    select: { id: true, number: true },
  });
}
