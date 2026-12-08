import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import type { ProductList } from '@tunivibe/schemas';
import { ENV, type Env } from '../src/config/env.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { jpeg } from './helpers/images.js';
import { makeProduct } from './helpers/products.js';

const url = '/api/admin/products';

describe('Hoodies: reading and deleting (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  const list = async (query: Record<string, string | number> = {}) => (await t.agent.get(url).query(query).expect(200)).body as ProductList;
  const names = (found: ProductList) => found.items.map((item) => item.name);

  it('shows one hoodie with everything the form needs', async () => {
    const id = await makeProduct(t.prisma, {
      name: 'Été',
      line: 'Ma phrase',
      priceMillimes: 89500,
      colours: [
        { name: 'Noir', stock: { s: 1, m: 2, l: 3, xl: 4 }, photos: 2 },
        { name: 'Blanc', stock: { s: 0, m: 0, l: 0, xl: 0 } },
      ],
    });
    const { body } = await t.agent.get(`${url}/${id}`).expect(200);
    expect(body).toMatchObject({
      id, name: 'Été', slug: null, priceMillimes: 89500, audience: 'unisex', status: 'draft', line: 'Ma phrase', lineSource: '',
      summary: '', description: '', fit: '', care: '', sizes: ['s', 'm', 'l', 'xl'], version: 1, recentSaveIds: [], firstLiveAt: null, drop: null,
    });
    expect(body.colours.map((entry: { colour: { nameFr: string } }) => entry.colour.nameFr)).toEqual(['Noir', 'Blanc']);
    expect(body.colours[0].stock).toEqual({ s: 1, m: 2, l: 3, xl: 4 });
    expect(body.colours[0].photos).toHaveLength(2);
    expect(body.colours[0].photos[0].urls.small).toContain(`/api/photos/${body.colours[0].photos[0].id}-480.webp`);
    expect(body).not.toHaveProperty('searchText');
    await t.agent.get(`${url}/${randomUUID()}`).expect(404);
  });

  it('lists the newest first, 20 per page, and the last page instead of one that does not exist', async () => {
    for (let i = 1; i <= 21; i++) await makeProduct(t.prisma, { name: `Hoodie ${i}`, createdAt: new Date(2026, 0, i) });
    const first = await list();
    expect([first.total, first.page, first.pages, first.items.length]).toEqual([21, 1, 2, 20]);
    expect(first.items[0]!.name).toBe('Hoodie 21');
    expect(names(await list({ page: 2 }))).toEqual(['Hoodie 1']);
    const tooFar = await list({ page: 99 });
    expect([tooFar.page, ...names(tooFar)]).toEqual([2, 'Hoodie 1']);
    expect(await list({ search: 'rien' })).toEqual({ items: [], total: 0, page: 1, pages: 1 });
  });

  it('finds a hoodie by its name or its line, without capitals or accents', async () => {
    await makeProduct(t.prisma, { name: 'Été' });
    await makeProduct(t.prisma, { name: 'Hiver', line: 'Nuit à La Marsa' });
    expect(names(await list({ search: 'ETE' }))).toEqual(['Été']);
    expect(names(await list({ search: ' la  marsa ' }))).toEqual(['Hiver']);
  });

  it('treats %, _ and \\ as ordinary characters', async () => {
    await makeProduct(t.prisma, { name: 'Remise 10%' });
    await makeProduct(t.prisma, { name: 'Nuit_blanche' });
    await makeProduct(t.prisma, { name: 'Antislash \\' });
    expect(names(await list({ search: '%' }))).toEqual(['Remise 10%']);
    expect(names(await list({ search: '_' }))).toEqual(['Nuit_blanche']);
    expect(names(await list({ search: '\\' }))).toEqual(['Antislash \\']);
  });

  it('separates online, draft and sold out', async () => {
    const none = { s: 0, m: 0 };
    await makeProduct(t.prisma, { name: 'En ligne', status: 'live', colours: [{ name: 'Noir', stock: none }, { name: 'Blanc', stock: { s: 0, m: 1 } }] });
    await makeProduct(t.prisma, { name: 'Épuisé', status: 'live', colours: [{ name: 'Noir', stock: none }] });
    await makeProduct(t.prisma, { name: 'Brouillon', status: 'draft', colours: [{ name: 'Noir', stock: none }] });
    for (const [status, name] of [['live', 'En ligne'], ['soldOut', 'Épuisé'], ['draft', 'Brouillon']] as const) {
      const found = await list({ status });
      expect([found.total, found.items[0]!.name, found.items[0]!.status]).toEqual([1, name, status]);
    }
    expect((await list()).total).toBe(3);
  });

  it('filters by who the hoodie is for, exactly as entered', async () => {
    for (const audience of ['men', 'women', 'unisex'] as const) await makeProduct(t.prisma, { name: audience, audience });
    expect(names(await list({ audience: 'men' }))).toEqual(['men']);
    expect(names(await list({ audience: 'unisex' }))).toEqual(['unisex']);
    await t.agent.get(url).query({ audience: 'cats' }).expect(400);
  });

  it('adds up the colours and warns when one of them runs low', async () => {
    await makeProduct(t.prisma, {
      colours: [
        { name: 'Noir', stock: { s: 10, m: 8, l: 0, xl: 9 } },
        { name: 'Blanc', stock: { s: 10, m: 2, l: 0, xl: 0 } },
      ],
    });
    expect((await list()).items[0]!.stock).toEqual([
      { size: 's', total: 20, state: 'ok' },
      { size: 'm', total: 10, state: 'low' },
      { size: 'l', total: 0, state: 'out' },
      { size: 'xl', total: 9, state: 'low' },
    ]);
  });

  it('shows no stock for a hoodie without colours', async () => {
    await makeProduct(t.prisma);
    expect((await list()).items[0]!).toMatchObject({ stock: [], photo: null, priceMillimes: null });
  });

  it('uses the first photo of the first colour', async () => {
    const id = await makeProduct(t.prisma, { colours: [{ name: 'Noir', stock: {}, photos: 2 }, { name: 'Blanc', stock: {}, photos: 1 }] });
    const main = (await t.agent.get(`${url}/${id}`)).body.colours[0].photos[0];
    expect((await list()).items[0]!.photo).toEqual(main);
  });

  it('deletes a hoodie, its stock and its photo files', async () => {
    const id = await makeProduct(t.prisma, { colours: [{ name: 'Noir', stock: { m: 5 } }] });
    const other = await makeProduct(t.prisma, { colours: [{ name: 'Noir', stock: { m: 5 } }] });
    const place = await t.prisma.productColour.findFirstOrThrow({ where: { productId: id } });
    const photo = (await t.agent.post('/api/admin/photos').attach('photo', await jpeg(), 'a.jpg')).body.id as string;
    await t.prisma.photo.update({ where: { id: photo }, data: { productColourId: place.id } });

    await t.agent.delete(`${url}/${id}`).expect(204);
    expect(await t.prisma.product.findMany({ select: { id: true } })).toEqual([{ id: other }]);
    expect([await t.prisma.variant.count(), await t.prisma.photo.count(), await t.prisma.colour.count()]).toEqual([1, 0, 1]);
    expect(await readdir(t.app.get<Env>(ENV).photosDir)).toEqual([]);
    await t.agent.delete(`${url}/${id}`).expect(404);
  });

  describe('in a drop', () => {
    const inStock = { colours: [{ name: 'Noir', stock: { s: 5 } }] };
    const nothing = { colours: [{ name: 'Noir', stock: { s: 0 } }] };
    const hoodie = (name: string, rest: Parameters<typeof makeProduct>[1] = {}) => makeProduct(t.prisma, { name, status: 'live', ...inStock, ...rest });

    it('is ready until the drop is out, even without stock', async () => {
      await hoodie('Sans drop');
      await makeDrop(t.prisma, { releaseAt: null, hoodies: [await hoodie('Sans date')] });
      await makeDrop(t.prisma, { releaseAt: minutes(60), hoodies: [await hoodie('Prévu'), await hoodie('Prévu sans stock', nothing), await hoodie('Prévu en brouillon', { status: 'draft' })] });
      await makeDrop(t.prisma, { releaseAt: minutes(-60), hoodies: [await hoodie('Sorti'), await hoodie('Sorti et épuisé', nothing), await hoodie('Brouillon', { status: 'draft' })] });

      const found = async (status: string) => names(await list({ status })).sort();
      expect(await found('ready')).toEqual(['Prévu', 'Prévu sans stock', 'Sans date']);
      expect(await found('live')).toEqual(['Sans drop', 'Sorti']);
      expect(await found('soldOut')).toEqual(['Sorti et épuisé']);
      expect(await found('draft')).toEqual(['Brouillon', 'Prévu en brouillon']);
      for (const { name, status } of (await list()).items) expect([name, await found(status)]).toEqual([name, expect.arrayContaining([name])]);
    });

    it('is found by its drop, and the others by having none', async () => {
      const seul = await hoodie('Sans drop');
      const id = await makeDrop(t.prisma, { name: 'Drop 002', hoodies: [await hoodie('Dedans')] });
      expect(names(await list({ drop: id }))).toEqual(['Dedans']);
      expect(names(await list({ drop: 'none' }))).toEqual(['Sans drop']);
      expect((await list({ drop: seul })).total).toBe(0);
      await t.agent.get(url).query({ drop: 'autre' }).expect(400);
    });

    it('says which drop it is in, and whether that one is out', async () => {
      const [planned, undated, out, draftOut, waiting] = [
        await hoodie('prévu'), await hoodie('sans date'), await hoodie('sorti'), await hoodie('brouillon sorti', { status: 'draft' }), await hoodie('en attente', { status: 'draft' }),
      ];
      const later = await makeDrop(t.prisma, { name: 'Drop 003', releaseAt: minutes(60), hoodies: [planned] });
      await makeDrop(t.prisma, { name: 'Drop 004', hoodies: [undated] });
      await makeDrop(t.prisma, { name: 'Drop 001', releaseAt: minutes(-60), hoodies: [out, draftOut] });
      await makeDrop(t.prisma, { name: 'Drop 002', releaseAt: minutes(-30), hoodies: [waiting] });
      const dropOf = async (id: string) => (await t.agent.get(`${url}/${id}`).expect(200)).body.drop;
      expect(await dropOf(planned)).toEqual({ id: later, name: 'Drop 003', releaseAt: minutes(60).toISOString(), state: 'planned' });
      expect(await dropOf(undated)).toMatchObject({ name: 'Drop 004', releaseAt: null, state: 'planned' });
      expect(await dropOf(out)).toMatchObject({ name: 'Drop 001', state: 'out' });
      expect(await dropOf(draftOut)).toMatchObject({ name: 'Drop 001', state: 'out' });
      expect(await dropOf(waiting)).toMatchObject({ name: 'Drop 002', state: 'waiting' });
      expect((await list({ drop: later })).items[0]!.drop).toMatchObject({ name: 'Drop 003', state: 'planned' });
    });

    it('has been online since the release, even if nobody touched the drop since', async () => {
      const [sold, older, draft, ready] = [
        await hoodie('en vente'), await hoodie('déjà en vente avant', { firstLiveAt: minutes(-500) }), await hoodie('brouillon', { status: 'draft' }), await hoodie('prêt'),
      ];
      await makeDrop(t.prisma, { releaseAt: minutes(-60), hoodies: [sold, older, draft] });
      await makeDrop(t.prisma, { releaseAt: minutes(60), hoodies: [ready] });
      const since = async (id: string) => (await t.agent.get(`${url}/${id}`).expect(200)).body.firstLiveAt;
      expect(await since(sold)).toBe(minutes(-60).toISOString());
      expect(await since(older)).toBe(minutes(-500).toISOString());
      expect([await since(draft), await since(ready)]).toEqual([null, null]);
    });

    it('leaves a drop that came out remembered as out when its last hoodie online is deleted', async () => {
      const last = await hoodie('Le dernier');
      const id = await makeDrop(t.prisma, { releaseAt: minutes(-60), hoodies: [last] });
      await t.agent.delete(`${url}/${last}`).expect(204);
      expect(await t.prisma.drop.findUniqueOrThrow({ where: { id } })).toMatchObject({ releasedAt: minutes(-60) });
    });
  });

  it('is closed without signing in', async () => {
    await t.anonymous.get(url).expect(401);
    await t.anonymous.get(`${url}/${randomUUID()}`).expect(401);
    await t.anonymous.delete(`${url}/${randomUUID()}`).expect(401);
  });
});
