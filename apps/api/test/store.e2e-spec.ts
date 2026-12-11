import type { StoreHome, StoreNextDrop } from '@tunivibe/schemas';
import { StoreService } from '../src/store/store.service.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { makeProduct } from './helpers/products.js';

describe('The store: next drop and home page (e2e)', () => {
  let t: TestApp;
  let slugs = 0;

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
      colours: [{ name: 'Noir', stock: { s: 5 }, photos: 1 }],
      ...data,
    });
  const home = (now = minutes(0)) => t.app.get(StoreService).home(now);
  const nextDrop = async () => (await t.anonymous.get('/api/store/next-drop').expect(200)).body as StoreNextDrop;

  it('opens both routes to anyone, never cached', async () => {
    for (const path of ['/api/store/next-drop', '/api/store/home']) {
      const res = await t.anonymous.get(path).expect(200);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(Date.parse((res.body as { now: string }).now)).not.toBeNaN();
    }
  });

  it('announces the next announced drop, and only what was announced', async () => {
    await makeDrop(t.prisma, { name: 'Plus tard', releaseAt: minutes(10), announced: true, hoodies: [await hoodie('caché a')] });
    await makeDrop(t.prisma, { name: 'Bientôt', introFr: 'Vite.', introEn: 'Soon.', releaseAt: minutes(5), announced: true, hoodies: [await hoodie('caché b')] });
    await makeDrop(t.prisma, { name: 'Secret', releaseAt: minutes(2) });
    await makeDrop(t.prisma, { name: 'En attente', releaseAt: minutes(-1), announced: true });

    const { next } = await nextDrop();
    expect(next).toEqual({ name: 'Bientôt', introFr: 'Vite.', introEn: 'Soon.', releaseAt: minutes(5).toISOString() });
    expect(Object.keys(next!)).toEqual(['name', 'introFr', 'introEn', 'releaseAt']);
    expect((await home()).next?.name).toBe('Bientôt');
  });

  it('announces nothing when no drop is announced', async () => {
    await makeDrop(t.prisma, { name: 'Secret', releaseAt: minutes(5) });
    expect((await nextDrop()).next).toBeNull();
  });

  it('shows the drop that is out, with its first four hoodies on sale in order', async () => {
    const ids = [
      await hoodie('zéro'),
      await hoodie('un', { status: 'draft', slug: null }),
      await hoodie('deux'),
      await hoodie('trois'),
      await hoodie('quatre'),
      await hoodie('cinq'),
    ];
    await makeDrop(t.prisma, { name: 'Drop 001', introFr: 'Le premier.', introEn: 'The first.', releaseAt: minutes(-1), hoodies: ids });

    const found = await home();
    expect(found.shown?.name).toBe('Drop 001');
    expect(found.shown?.introEn).toBe('The first.');
    expect(found.shown?.hoodies.map((card) => card.name)).toEqual(['zéro', 'deux', 'trois', 'quatre']);
    expect(found.latest).toEqual([]);
  });

  it('hides every hoodie of a drop that is not out, before its minute', async () => {
    await makeDrop(t.prisma, { name: 'Dans une minute', releaseAt: minutes(1), announced: true, hoodies: [await hoodie('secret', { line: 'phrase cachée' })] });
    await makeDrop(t.prisma, { name: 'À la minute', releaseAt: minutes(0), hoodies: [await hoodie('maintenant')] });
    await hoodie('brouillon', { status: 'draft', slug: null });

    const text = JSON.stringify(await home());
    expect(text).not.toContain('secret');
    expect(text).not.toContain('phrase cachée');
    expect(text).not.toContain('brouillon');
    expect(text).toContain('maintenant');
    expect(JSON.stringify(await nextDrop())).not.toContain('secret');
  });

  it('shows the latest hoodies when no drop is shown', async () => {
    await hoodie('il y a 30', { firstLiveAt: minutes(-30) });
    await hoodie('il y a 10', { firstLiveAt: minutes(-10) });
    await hoodie('il y a 20', { firstLiveAt: minutes(-20) });

    const found = await home();
    expect(found.shown).toBeNull();
    expect(found.latest.map((card) => card.name)).toEqual(['il y a 10', 'il y a 20', 'il y a 30']);
  });

  it('describes a card', async () => {
    await hoodie('carte', {
      priceMillimes: 89_500,
      line: 'La phrase.',
      colours: [
        { name: 'Bordeaux', stock: { s: 0, m: 0 }, photos: 1 },
        { name: 'Sable', stock: { s: 0 }, photos: 2 },
      ],
    });
    await t.prisma.colour.update({ where: { nameKey: 'bordeaux' }, data: { nameEn: 'Burgundy', hex: '#722F37' } });

    const [card] = (await home()).latest;
    expect(card).toMatchObject({ name: 'carte', priceMillimes: 89_500, line: 'La phrase.', soldOut: true, second: null });
    expect(card!.slug).toMatch(/^carte-\d+$/);
    expect(card!.colours).toEqual([
      { nameFr: 'Bordeaux', nameEn: 'Burgundy', hex: '#722F37' },
      { nameFr: 'Sable', nameEn: 'Sable', hex: '#0B0B0B' },
    ]);
    expect(card!.photo?.urls.small).toMatch(/-480\.webp$/);
  });

  it('gives the second photo of the first colour, and is not sold out with one piece left', async () => {
    await hoodie('deux photos', { colours: [{ name: 'Noir', stock: { s: 0, m: 1 }, photos: 2 }] });
    const [card] = (await home()).latest;
    expect(card!.second).not.toBeNull();
    expect(card!.second!.id).not.toBe(card!.photo!.id);
    expect(card!.soldOut).toBe(false);
  });

  it('answers the same through the route', async () => {
    await hoodie('par la route');
    const body = (await t.anonymous.get('/api/store/home').expect(200)).body as StoreHome;
    expect(body.latest.map((card) => card.name)).toEqual(['par la route']);
  });
});
