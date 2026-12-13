import type { DropListItem, ProductDetail } from '@tunivibe/schemas';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { makeOrder, orderableHoodie } from './helpers/orders.js';
import { makeProduct, updateBody } from './helpers/products.js';

describe('The hoodies and drops, with orders (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  const detail = async (id: string) => (await t.agent.get(`/api/admin/products/${id}`).expect(200)).body as ProductDetail;

  it('counts the pieces to send per colour and size', async () => {
    const hoodie = await orderableHoodie(t.prisma, 'Nuit', 10);
    await makeOrder(t.prisma, hoodie, { quantity: 2 });
    await makeOrder(t.prisma, hoodie, { quantity: 1, status: 'beingPrepared' });
    await makeOrder(t.prisma, hoodie, { quantity: 1, status: 'onItsWay' });
    await makeOrder(t.prisma, hoodie, { quantity: 3, status: 'cancelled' });
    const shown = await detail(hoodie.productId);
    expect(shown.colours[0]!.toSend).toEqual({ m: 3 });
    const none = await makeProduct(t.prisma, { name: 'Sable', colours: [{ name: 'Noir', stock: { s: 2 } }] });
    expect((await detail(none)).colours[0]!.toSend).toEqual({});
  });

  it('refuses to delete a hoodie somebody ordered', async () => {
    const hoodie = await orderableHoodie(t.prisma);
    await makeOrder(t.prisma, hoodie, { status: 'cancelled' });
    expect((await t.agent.delete(`/api/admin/products/${hoodie.productId}`).expect(409)).body).toMatchObject({ reason: 'ordered' });
    expect(await t.prisma.product.count({ where: { id: hoodie.productId } })).toBe(1);
    const free = await orderableHoodie(t.prisma, 'Sable');
    await t.agent.delete(`/api/admin/products/${free.productId}`).expect(204);
  });

  it('refuses to remove a colour or size an order in progress has, and allows it once the orders are finished', async () => {
    const productId = await makeProduct(t.prisma, {
      name: 'Nuit',
      status: 'draft',
      colours: [
        { name: 'Noir', stock: { m: 4, l: 2 }, photos: 1 },
        { name: 'Blanc', stock: { m: 1, l: 1 }, photos: 1 },
      ],
    });
    const noirM = await t.prisma.variant.findFirstOrThrow({ where: { size: 'm', productColour: { productId, colour: { nameFr: 'Noir' } } } });
    const blancL = await t.prisma.variant.findFirstOrThrow({ where: { size: 'l', productColour: { productId, colour: { nameFr: 'Blanc' } } } });
    const order = await makeOrder(t.prisma, { productId, variantId: noirM.id });
    const blancOrder = await makeOrder(t.prisma, { productId, variantId: blancL.id }, { status: 'onItsWay' });
    const before = await detail(productId);
    const [noir, blanc] = before.colours.map((entry) => entry.colour.id) as [string, string];

    const withoutM = updateBody(before, {
      sizes: ['l'],
      stock: [
        { colourId: noir, size: 'm', was: 4, now: null },
        { colourId: blanc, size: 'm', was: 1, now: null },
      ],
    });
    expect((await t.agent.put(`/api/admin/products/${productId}`).send(withoutM).expect(409)).body).toEqual({ reason: 'ordersInProgress', colourIds: [], sizes: ['m'] });

    const withoutBlanc = updateBody(before, {
      colours: before.colours.slice(0, 1).map((entry) => ({ colourId: entry.colour.id, photoIds: entry.photos.map((photo) => photo.id) })),
      stock: [
        { colourId: blanc, size: 'm', was: 1, now: null },
        { colourId: blanc, size: 'l', was: 1, now: null },
      ],
    });
    expect((await t.agent.put(`/api/admin/products/${productId}`).send(withoutBlanc).expect(409)).body).toEqual({ reason: 'ordersInProgress', colourIds: [blanc], sizes: [] });
    expect((await detail(productId)).version).toBe(before.version);

    await t.prisma.order.updateMany({ where: { id: { in: [order.id, blancOrder.id] } }, data: { status: 'delivered' } });
    await t.agent.put(`/api/admin/products/${productId}`).send(withoutM).expect(200);
    expect((await t.prisma.orderLine.findFirstOrThrow({ where: { orderId: order.id } })).variantId).toBeNull();
  });

  it('counts the pieces sold of a drop, and those left', async () => {
    const hoodie = await orderableHoodie(t.prisma, 'Nuit', 6);
    const other = await orderableHoodie(t.prisma, 'Sable', 4);
    await makeDrop(t.prisma, { name: 'Drop 001', releaseAt: minutes(-60), hoodies: [hoodie.productId, other.productId] });
    await makeOrder(t.prisma, hoodie, { quantity: 2 });
    await makeOrder(t.prisma, other, { quantity: 1, status: 'delivered' });
    await makeOrder(t.prisma, hoodie, { quantity: 3, status: 'cancelled' });
    await makeOrder(t.prisma, hoodie, { quantity: 1, status: 'returned' });
    const [drop] = (await t.agent.get('/api/admin/drops').expect(200)).body as DropListItem[];
    expect(drop).toMatchObject({ piecesSold: 3, piecesLeft: 10 });
  });
});
