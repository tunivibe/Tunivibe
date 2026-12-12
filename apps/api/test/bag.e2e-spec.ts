import { randomUUID } from 'node:crypto';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeProduct } from './helpers/products.js';

describe('The bag (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  it('keeps a bag and its lines, removed with their hoodie', async () => {
    const productId = await makeProduct(t.prisma, { name: 'Sweat', status: 'live', slug: 'sweat', priceMillimes: 89_000, colours: [{ name: 'Noir', stock: { m: 2 } }] });
    const variant = await t.prisma.variant.findFirstOrThrow({ where: { productColour: { productId } } });
    const bag = await t.prisma.bag.create({ data: { tokenHash: randomUUID() } });
    await t.prisma.bagLine.create({ data: { bagId: bag.id, variantId: variant.id, quantity: 1 } });
    expect(await t.prisma.bagLine.count()).toBe(1);
    await t.prisma.product.delete({ where: { id: productId } });
    expect(await t.prisma.bagLine.count()).toBe(0);
    expect(await t.prisma.bag.count()).toBe(1);
  });
});
