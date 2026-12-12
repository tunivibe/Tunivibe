import { randomBytes } from 'node:crypto';
import type { StoreHome, StoreHoodiePage, StoreShop } from '@tunivibe/schemas';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { makeProduct } from './helpers/products.js';

describe("The store's pages and held pieces (e2e)", () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  const get = async <T>(path: string) => (await t.anonymous.get(path).expect(200)).body as T;

  it('shows a size whose pieces are all held as sold out, and gives it back when the hold ends', async () => {
    const id = await makeProduct(t.prisma, { name: 'Sweat', status: 'live', slug: 'sweat', priceMillimes: 89_000, audience: 'men', colours: [{ name: 'Noir', stock: { m: 1, l: 2 }, photos: 1 }] });
    await makeDrop(t.prisma, { name: 'Drop 001', releaseAt: minutes(-1), hoodies: [id] });
    const bag = randomBytes(32).toString('base64url');
    await t.anonymous.post('/api/store/bag/lines').set('X-Bag', bag).send({ slug: 'sweat', colour: 'noir', size: 'm' }).expect(200);

    const inM = async () => ({
      shop: (await get<StoreShop>('/api/store/hoodies?for=men')).hoodies[0]!.colours[0]!.sizes.find((size) => size.size === 'm')!.inStock,
      page: (await get<StoreHoodiePage>('/api/store/hoodies/sweat')).hoodie.colours[0]!.sizes.find((size) => size.size === 'm')!.inStock,
    });
    expect(await inM()).toEqual({ shop: false, page: false });
    // L is still in stock, so the home card isn't sold out; hold both L pieces too
    expect((await get<StoreHome>('/api/store/home')).shown!.hoodies[0]!.soldOut).toBe(false);
    for (let piece = 0; piece < 2; piece += 1) await t.anonymous.post('/api/store/bag/lines').set('X-Bag', bag).send({ slug: 'sweat', colour: 'noir', size: 'l' }).expect(200);
    expect((await get<StoreHome>('/api/store/home')).shown!.hoodies[0]!.soldOut).toBe(true);

    // The hold ends by the clock, with nothing run
    await t.prisma.bagLine.updateMany({ data: { heldUntil: new Date(Date.now() - 60_000) } });
    expect(await inM()).toEqual({ shop: true, page: true });
    expect((await get<StoreHome>('/api/store/home')).shown!.hoodies[0]!.soldOut).toBe(false);
  });
});
