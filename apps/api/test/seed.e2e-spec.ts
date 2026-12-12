import { readdir } from 'node:fs/promises';
import type { StoreHome, StoreShop } from '@tunivibe/schemas';
import { ENV, type Env } from '../src/config/env.js';
import { catalogueSize, clearCatalogue, seedDemo } from '../src/seed/demo.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { jpeg } from './helpers/images.js';

// Each test fills a whole catalogue, photos included: about 5 seconds on a busy computer, so more than the usual limit
describe('The demo catalogue (e2e)', { timeout: 20_000 }, () => {
  let t: TestApp;
  let photosDir: string;

  beforeEach(async () => {
    t = await createTestApp();
    photosDir = t.app.get<Env>(ENV).photosDir;
  });

  afterEach(async () => {
    await t.app.close();
  });

  const get = async <T>(path: string) => (await t.anonymous.get(path).expect(200)).body as T;

  it('fills the shop and the home page', async () => {
    const summary = await seedDemo(t.prisma, { photosDir });
    expect(summary.hoodies).toBeGreaterThanOrEqual(30);

    const men = await get<StoreShop>('/api/store/hoodies?for=men');
    expect(men.hoodies.length).toBeGreaterThan(24); // enough for "Afficher plus" twice
    expect(men.hoodies.some((one) => one.colours.every((colour) => colour.sizes.every((size) => !size.inStock)))).toBe(true);
    expect((await get<StoreShop>('/api/store/hoodies?for=women')).hoodies.length).toBeGreaterThanOrEqual(6);

    const drop = await get<StoreShop>('/api/store/hoodies?for=drop');
    expect(drop.drop?.name).toBe('Drop 001');
    expect(drop.hoodies.length).toBeGreaterThanOrEqual(6);
    expect(drop.next?.name).toBe('Drop 002');

    const home = await get<StoreHome>('/api/store/home');
    expect(home.shown?.hoodies).toHaveLength(4);
    expect(home.lines).toHaveLength(3);
    expect(home.sides.men).not.toBeNull();
    expect(home.sides.women).not.toBeNull();
  });

  it('writes a photo for every colour, as the API serves them', async () => {
    const summary = await seedDemo(t.prisma, { photosDir });
    const files = await readdir(photosDir);
    expect(summary.photos).toBeGreaterThan(0);
    expect(files.filter((file) => file.endsWith('-960.webp'))).toHaveLength(summary.photos);
    const [one] = (await get<StoreShop>('/api/store/hoodies?for=men')).hoodies;
    const photo = one!.colours[0]!.photo!;
    await t.anonymous.get(new URL(photo.urls.medium).pathname).expect(200).expect('content-type', 'image/webp');
  });

  it('uses your own photos in turn, and draws one where yours would be refused', async () => {
    await seedDemo(t.prisma, { photosDir, photos: [await jpeg({ width: 1200, height: 1500 }), await jpeg({ width: 400, height: 500 })] });
    const sizes = await t.prisma.photo.groupBy({ by: ['width', 'height'], _count: true });
    const counts = Object.fromEntries(sizes.map((size) => [`${size.width}x${size.height}`, size._count]));
    // Every other photo is yours; the too-small one is replaced by a drawn photo (900 × 1200)
    expect(counts['1200x1500']).toBeGreaterThan(10);
    expect(counts['900x1200']).toBeGreaterThan(10);
    expect(Object.keys(counts).sort()).toEqual(['1200x1500', '900x1200']);
  });

  it('keeps the announced drop hidden until its time', async () => {
    const now = new Date();
    await seedDemo(t.prisma, { photosDir, now, releaseInMinutes: 5 });
    const next = await t.prisma.drop.findUniqueOrThrow({ where: { nameKey: 'drop 002' }, include: { products: true } });
    expect(next.releaseAt?.getTime()).toBe(Math.floor(now.getTime() / 60_000) * 60_000 + 5 * 60_000);
    expect(next.announced).toBe(true);
    for (const door of ['men', 'women', 'drop']) {
      const text = JSON.stringify(await get<StoreShop>(`/api/store/hoodies?for=${door}`));
      for (const hoodie of next.products) expect(text).not.toContain(hoodie.name);
    }
  });

  it('gives the dashboard drafts to work on', async () => {
    await seedDemo(t.prisma, { photosDir });
    expect(await t.prisma.product.count({ where: { status: 'draft' } })).toBeGreaterThanOrEqual(2);
    expect(await t.prisma.drop.count({ where: { releaseAt: null } })).toBe(1);
  });

  it('counts and clears the catalogue, photos included, and leaves the team alone', async () => {
    expect(await catalogueSize(t.prisma)).toEqual({ hoodies: 0, drops: 0 });
    await seedDemo(t.prisma, { photosDir });
    expect((await catalogueSize(t.prisma)).hoodies).toBeGreaterThan(0);

    await clearCatalogue(t.prisma, photosDir);
    expect(await catalogueSize(t.prisma)).toEqual({ hoodies: 0, drops: 0 });
    expect(await t.prisma.photo.count()).toBe(0);
    expect(await readdir(photosDir)).toEqual([]);
    expect(await t.prisma.teamMember.count()).toBe(1);
    // Filled again over the colours it left
    await seedDemo(t.prisma, { photosDir });
  });
});
