import type { StoreShop } from '@tunivibe/schemas';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { makeProduct } from './helpers/products.js';

describe('The store: the shop (e2e)', () => {
  let t: TestApp;
  let slugs = 0;
  const days = (count: number) => minutes(count * 24 * 60);

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  /** A hoodie as the team saves it: online ones have an address and a price. */
  const hoodie = (name: string, data: Parameters<typeof makeProduct>[1] = {}) =>
    makeProduct(t.prisma, {
      name,
      status: 'live',
      slug: `${name.replace(/\W+/g, '-').toLowerCase()}-${(slugs += 1)}`,
      priceMillimes: 89_000,
      audience: 'men',
      colours: [{ name: 'Noir', stock: { s: 5 }, photos: 1 }],
      ...data,
    });
  const shop = async (door: string) => (await t.anonymous.get(`/api/store/hoodies?for=${door}`).expect(200)).body as StoreShop;
  const names = (answer: StoreShop) => answer.hoodies.map((one) => one.name).sort();

  it('is open to anyone, never cached, and checks its door', async () => {
    for (const door of ['men', 'women', 'drop']) {
      const res = await t.anonymous.get(`/api/store/hoodies?for=${door}`).expect(200);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(Date.parse((res.body as StoreShop).now)).not.toBeNaN();
    }
    await t.anonymous.get('/api/store/hoodies?for=all').expect(400);
    await t.anonymous.get('/api/store/hoodies').expect(400);
  });

  it('puts Mixte hoodies behind both doors', async () => {
    await hoodie('homme', { audience: 'men' });
    await hoodie('femme', { audience: 'women' });
    await hoodie('mixte', { audience: 'unisex' });

    expect(names(await shop('men'))).toEqual(['homme', 'mixte']);
    expect(names(await shop('women'))).toEqual(['femme', 'mixte']);
    expect((await shop('men')).drop).toBeNull();
  });

  it('shows the drop behind its door only while it is shown', async () => {
    await hoodie('sans drop');
    const out = [await hoodie('premier', { audience: 'women' }), await hoodie('second')];
    await makeDrop(t.prisma, { name: 'Drop 001', introFr: 'Le premier.', introEn: 'The first.', releaseAt: minutes(-1), hoodies: out });
    await makeDrop(t.prisma, { name: 'Drop 002', introFr: 'Bientôt.', releaseAt: minutes(5), announced: true, hoodies: [await hoodie('annoncé')] });

    const drop = await shop('drop');
    expect(drop.drop).toEqual({ name: 'Drop 001', introFr: 'Le premier.', introEn: 'The first.' });
    expect(drop.hoodies.map((one) => [one.name, one.dropPosition])).toEqual([['premier', 0], ['second', 1]]);
    expect(drop.next?.name).toBe('Drop 002');

    const men = await shop('men');
    expect(names(men)).toEqual(['sans drop', 'second']);
    expect(men.hoodies.every((one) => one.dropPosition === null)).toBe(true);
    expect(men.drop).toBeNull();
    expect(men.next?.name).toBe('Drop 002');
  });

  it('shows nothing behind the drop door without a shown drop', async () => {
    await hoodie('sans drop');
    const answer = await shop('drop');
    expect(answer.drop).toBeNull();
    expect(answer.hoodies).toEqual([]);
  });

  it('keeps hoodies of earlier drops, sold out ones included', async () => {
    await makeDrop(t.prisma, { name: 'Ancien', releaseAt: minutes(-60), hoodies: [await hoodie('épuisé', { colours: [{ name: 'Noir', stock: { s: 0 }, photos: 1 }] })] });
    await makeDrop(t.prisma, { name: 'Récent', releaseAt: minutes(-1), hoodies: [await hoodie('récent')] });

    const men = await shop('men');
    expect(names(men)).toEqual(['récent', 'épuisé']);
    expect(men.hoodies.find((one) => one.name === 'épuisé')?.colours[0]?.sizes).toEqual([
      { size: 's', inStock: false },
      { size: 'm', inStock: false },
      { size: 'l', inStock: false },
      { size: 'xl', inStock: false },
    ]);
  });

  it('gives each colour its photos and its own stock per size', async () => {
    await hoodie('deux couleurs', {
      sizes: ['s', 'm', 'l'],
      colours: [
        { name: 'Noir', stock: { s: 0, m: 2 }, photos: 2 },
        { name: 'Blanc', stock: { m: 0, l: 1 }, photos: 1 },
      ],
    });

    const [found] = (await shop('men')).hoodies;
    const [black, white] = found!.colours;
    expect(black).toMatchObject({ key: 'noir', nameFr: 'Noir', nameEn: 'Noir', hex: '#0B0B0B' });
    expect(black!.sizes).toEqual([
      { size: 's', inStock: false },
      { size: 'm', inStock: true },
      { size: 'l', inStock: false },
    ]);
    expect(white!.key).toBe('blanc');
    expect(white!.sizes).toEqual([
      { size: 's', inStock: false },
      { size: 'm', inStock: false },
      { size: 'l', inStock: true },
    ]);
    expect(black!.photo?.urls.medium).toMatch(/-960\.webp$/);
    expect(black!.second).not.toBeNull();
    expect(white!.second).toBeNull();
    expect(found).toMatchObject({ name: 'deux couleurs', priceMillimes: 89_000, line: null, audience: 'men' });
  });

  it('marks what is new', async () => {
    await makeDrop(t.prisma, { name: 'Ancien', releaseAt: days(-2), hoodies: [await hoodie('drop terminé')] });
    await makeDrop(t.prisma, { name: 'Montré', releaseAt: minutes(-1), hoodies: [await hoodie('drop montré')] });
    await hoodie('il y a 3 jours', { firstLiveAt: days(-3) });
    await hoodie('il y a 20 jours', { firstLiveAt: days(-20) });

    const answer = await shop('men');
    const isNew = Object.fromEntries(answer.hoodies.map((one) => [one.name, one.isNew]));
    expect(isNew).toEqual({ 'drop montré': true, 'il y a 3 jours': true, 'il y a 20 jours': false, 'drop terminé': false });
    expect(answer.hoodies.find((one) => one.name === 'il y a 3 jours')?.seenAt).toBe(days(-3).toISOString());
  });

  it('never shows a hidden hoodie', async () => {
    await makeDrop(t.prisma, { name: 'Dans cinq minutes', releaseAt: minutes(5), announced: true, hoodies: [await hoodie('secret', { audience: 'unisex' })] });
    await hoodie('brouillon', { status: 'draft', slug: null, audience: 'unisex' });
    await hoodie('visible', { audience: 'unisex' });

    for (const door of ['men', 'women', 'drop']) {
      const text = JSON.stringify(await shop(door));
      expect(text).not.toContain('secret');
      expect(text).not.toContain('brouillon');
    }
  });
});
