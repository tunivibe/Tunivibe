import type { StoreHoodiePage } from '@tunivibe/schemas';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { makeProduct } from './helpers/products.js';

describe('The store: the hoodie page (e2e)', () => {
  let t: TestApp;
  let count = 0;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  /** A hoodie as the team saves it, at the address `<name>-<n>`; online ones have a price. */
  const hoodie = async (name: string, data: Parameters<typeof makeProduct>[1] = {}) => {
    count += 1;
    const slug = data.slug === null ? null : `${name.replace(/\W+/g, '-').toLowerCase()}-${count}`;
    const id = await makeProduct(t.prisma, { name, status: 'live', priceMillimes: 89_000, audience: 'men', colours: [{ name: 'Noir', stock: { s: 5 }, photos: 1 }], ...data, slug });
    return { id, slug: slug ?? '' };
  };
  const page = async (slug: string) => (await t.anonymous.get(`/api/store/hoodies/${slug}`).expect(200)).body as StoreHoodiePage;

  it('gives a hoodie on sale with its texts, colours and every photo', async () => {
    const { slug } = await hoodie('Sweat Noir', {
      line: 'Ma phrase',
      lineSource: 'La rue',
      summary: 'En bref.',
      description: 'Coton.',
      fit: 'Large.',
      care: 'À 30°.',
      sizes: ['s', 'm', 'l'],
      colours: [
        { name: 'Noir', stock: { s: 2, m: 0, l: 1 }, photos: 3 },
        { name: 'Blanc', stock: { m: 4 }, photos: 1 },
      ],
    });
    const res = await t.anonymous.get(`/api/store/hoodies/${slug}`).expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const { hoodie: found, now } = res.body as StoreHoodiePage;
    expect(Date.parse(now)).not.toBeNaN();
    expect(found).toMatchObject({ slug, name: 'Sweat Noir', priceMillimes: 89_000, line: 'Ma phrase', lineSource: 'La rue', audience: 'men', summary: 'En bref.', description: 'Coton.', fit: 'Large.', care: 'À 30°.' });
    const [black, white] = found.colours;
    expect(black).toMatchObject({ key: 'noir', nameFr: 'Noir' });
    expect(black!.photos).toHaveLength(3);
    expect(black!.photos[0]!.urls.medium).toMatch(/-960\.webp$/);
    expect(black!.sizes).toEqual([
      { size: 's', inStock: true },
      { size: 'm', inStock: false },
      { size: 'l', inStock: true },
    ]);
    expect(white!.key).toBe('blanc');
    expect(white!.photos).toHaveLength(1);
    expect(JSON.stringify(res.body)).not.toContain('"stock"');
  });

  it('answers the same 404 for a draft, a drop not out and an unknown address', async () => {
    await hoodie('Brouillon', { status: 'draft', slug: null });
    const draft = await hoodie('Ancien brouillon', { status: 'draft' });
    const secret = await hoodie('Sweat Secret', { line: 'phrase cachée' });
    await makeDrop(t.prisma, { name: 'Bientôt', releaseAt: minutes(5), announced: true, hoodies: [secret.id] });
    const bodies = [];
    for (const slug of [draft.slug, secret.slug, 'n-existe-pas']) {
      const res = await t.anonymous.get(`/api/store/hoodies/${slug}`).expect(404);
      bodies.push(res.body);
    }
    expect(bodies[0]).toEqual(bodies[1]);
    expect(bodies[1]).toEqual(bodies[2]);
    expect(JSON.stringify(bodies)).not.toContain('Secret');
  });

  it('shows a sold-out hoodie of an ended drop', async () => {
    const old = await hoodie('Épuisé', { colours: [{ name: 'Noir', stock: { s: 0 }, photos: 1 }] });
    await makeDrop(t.prisma, { name: 'Ancien', releaseAt: minutes(-60), hoodies: [old.id] });
    await makeDrop(t.prisma, { name: 'Récent', releaseAt: minutes(-1), hoodies: [(await hoodie('Récent')).id] });
    expect((await page(old.slug)).hoodie.colours[0]!.sizes.every((size) => !size.inStock)).toBe(true);
  });

  it("refuses an address too long to be a hoodie's", async () => {
    await t.anonymous.get(`/api/store/hoodies/${'x'.repeat(121)}`).expect(400);
  });

  it('suggests up to 4 hoodies its shop page would show, never hidden ones', async () => {
    const shown = [await hoodie('Drop un'), await hoodie('Drop femme', { audience: 'women' }), await hoodie('Drop deux')];
    await makeDrop(t.prisma, { name: 'Drop 001', releaseAt: minutes(-1), hoodies: shown.map((one) => one.id) });
    for (const name of ['Autre un', 'Autre deux', 'Autre trois']) await hoodie(name, { firstLiveAt: minutes(-30) });
    const secret = await hoodie('Sweat Secret');
    await makeDrop(t.prisma, { name: 'Bientôt', releaseAt: minutes(5), announced: true, hoodies: [secret.id] });
    const { alsoLike } = await page(shown[0]!.slug);
    expect(alsoLike).toHaveLength(4);
    expect(alsoLike[0]!.name).toBe('Drop deux');
    expect(alsoLike.map((one) => one.name)).not.toContain('Drop femme');
    expect(alsoLike.map((one) => one.name)).not.toContain('Drop un');
    expect(JSON.stringify(alsoLike)).not.toContain('Secret');
  });
});
