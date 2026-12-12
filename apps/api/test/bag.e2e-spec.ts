import { randomBytes, randomUUID } from 'node:crypto';
import type { StoreBag, StoreBagLineShown, StoreBagRefusal } from '@tunivibe/schemas';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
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

  // ——— Holding pieces (features/bag.md)
  const secret = () => randomBytes(32).toString('base64url');
  let count = 0;
  /** A hoodie on sale, `stock` pieces of M in black. */
  const hoodie = async (name: string, stock = 5, data: Parameters<typeof makeProduct>[1] = {}) => {
    count += 1;
    const slug = `${name.toLowerCase().replace(/\W+/g, '-')}-${count}`;
    const id = await makeProduct(t.prisma, { name, status: 'live', slug, priceMillimes: 89_000, colours: [{ name: 'Noir', stock: { m: stock }, photos: 1 }], ...data });
    return { id, slug };
  };
  const add = (bag: string, slug: string, size = 'm', colour = 'noir') => t.anonymous.post('/api/store/bag/lines').set('X-Bag', bag).send({ slug, colour, size });
  const read = async (bag: string) => (await t.anonymous.get('/api/store/bag').set('X-Bag', bag).expect(200)).body as StoreBag;
  const shown = (bag: StoreBag) => bag.lines[0] as StoreBagLineShown;
  const near = (iso: string | null, expected: Date) => expect(Math.abs(Date.parse(iso!) - expected.getTime())).toBeLessThan(5_000);
  const inMinutes = (count: number) => new Date(Date.now() + count * 60_000);

  it('creates the bag under the secret sent, once', async () => {
    const { slug } = await hoodie('Sweat');
    const bag = secret();
    await add(bag, slug).expect(200);
    await add(bag, slug).expect(200);
    expect(await t.prisma.bag.count()).toBe(1);
    expect(shown(await read(bag)).quantity).toBe(2);
    await t.anonymous.get('/api/store/bag').set('X-Bag', secret()).expect(404);
    await t.anonymous.get('/api/store/bag').set('X-Bag', 'trop-court').expect(400);
    const res = await t.anonymous.get('/api/store/bag').set('X-Bag', bag);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('holds the bag for 15 minutes from the last piece added', async () => {
    const { slug } = await hoodie('Sweat Noir', 5, { line: 'Ma phrase' });
    const bag = secret();
    const answer = (await add(bag, slug).expect(200)).body as StoreBag;
    near(answer.heldUntil, inMinutes(15));
    expect(answer).toMatchObject({ count: 1, subtotalMillimes: 89_000 });
    expect(shown(answer)).toMatchObject({ slug, name: 'Sweat Noir', line: 'Ma phrase', colour: { key: 'noir', nameFr: 'Noir' }, size: 'm', quantity: 1, priceMillimes: 89_000, state: 'held', holdable: true, max: 3 });
    expect(shown(answer).photo?.urls.medium).toMatch(/-960\.webp$/);
  });

  it('gives the last piece to one bag only', async () => {
    const { slug } = await hoodie('Dernier', 1);
    const [first, second] = await Promise.all([add(secret(), slug), add(secret(), slug)]);
    expect([first.status, second.status].sort((a, b) => a - b)).toEqual([200, 409]);
    const refused = (first.status === 409 ? first : second).body as StoreBagRefusal;
    expect(refused.reason).toBe('taken');
  });

  it('says when the last piece is already in its own bag', async () => {
    const { slug } = await hoodie('Dernier', 1);
    const bag = secret();
    await add(bag, slug).expect(200);
    expect((await add(bag, slug).expect(409)).body).toEqual({ reason: 'taken', own: true });
  });

  it('keeps to 3 pieces per size and 10 in the bag', async () => {
    const one = await hoodie('Un', 20);
    const bag = secret();
    for (let piece = 0; piece < 3; piece += 1) await add(bag, one.slug).expect(200);
    expect(((await add(bag, one.slug).expect(409)).body as StoreBagRefusal).reason).toBe('sizeLimit');
    for (const name of ['Deux', 'Trois']) {
      const other = await hoodie(name, 20);
      for (let piece = 0; piece < 3; piece += 1) await add(bag, other.slug).expect(200);
    }
    const last = await hoodie('Quatre', 20);
    await add(bag, last.slug).expect(200);
    expect(((await add(bag, last.slug).expect(409)).body as StoreBagRefusal).reason).toBe('bagLimit');
  });

  it('refuses a hoodie not on sale as an unknown one', async () => {
    const secretOne = await hoodie('Secret');
    await makeDrop(t.prisma, { name: 'Bientôt', releaseAt: minutes(5), announced: true, hoodies: [secretOne.id] });
    const bag = secret();
    const notOut = (await add(bag, secretOne.slug).expect(409)).body as StoreBagRefusal;
    const unknown = (await add(bag, 'n-existe-pas').expect(409)).body as StoreBagRefusal;
    expect(notOut).toEqual({ reason: 'notOnSale' });
    expect(unknown).toEqual(notOut);
    const wrongColour = (await add(bag, (await hoodie('Sweat')).slug, 'm', 'violet').expect(409)).body as StoreBagRefusal;
    expect(wrongColour).toEqual(notOut);
  });

  it('extends the hold when raising, never when lowering or opening', async () => {
    const { slug } = await hoodie('Sweat');
    const bag = secret();
    await add(bag, slug).expect(200);
    await add(bag, slug).expect(200);
    const line = await t.prisma.bagLine.findFirstOrThrow();
    await t.prisma.bagLine.update({ where: { id: line.id }, data: { heldUntil: inMinutes(10), firstHeldAt: inMinutes(-5) } });
    const held = (await t.prisma.bagLine.findFirstOrThrow()).heldUntil!.toISOString();
    const put = (quantity: number) => t.anonymous.put(`/api/store/bag/lines/${line.id}`).set('X-Bag', bag).send({ quantity }).expect(200);
    expect(((await put(1)).body as StoreBag).heldUntil).toBe(held);
    expect((await read(bag)).heldUntil).toBe(held);
    expect(((await t.anonymous.post('/api/store/bag/hold').set('X-Bag', bag).expect(200)).body as StoreBag).heldUntil).toBe(held);
    near(((await put(2)).body as StoreBag).heldUntil, inMinutes(15));
  });

  it('holds again after the end what is still available, and never 30 minutes after the first hold', async () => {
    const { slug } = await hoodie('Sweat', 1);
    const bag = secret();
    await add(bag, slug).expect(200);
    const line = await t.prisma.bagLine.findFirstOrThrow();
    await t.prisma.bagLine.update({ where: { id: line.id }, data: { heldUntil: inMinutes(-1), firstHeldAt: inMinutes(-16) } });
    expect(shown(await read(bag)).state).toBe('notHeld');
    const again = (await t.anonymous.post('/api/store/bag/hold').set('X-Bag', bag).expect(200)).body as StoreBag;
    expect(shown(again).state).toBe('held');
    near(again.heldUntil, inMinutes(14));
    // Someone else takes the piece while the hold is over
    await t.prisma.bagLine.update({ where: { id: line.id }, data: { heldUntil: inMinutes(-1) } });
    await add(secret(), slug).expect(200);
    const taken = (await t.anonymous.post('/api/store/bag/hold').set('X-Bag', bag).expect(200)).body as StoreBag;
    expect(shown(taken).state).toBe('unavailable');
    expect(taken.subtotalMillimes).toBe(0);
    // Past its 30 minutes: never held again
    const other = await hoodie('Autre', 5);
    const late = secret();
    await add(late, other.slug).expect(200);
    const lateLine = await t.prisma.bagLine.findFirstOrThrow({ where: { variant: { productColour: { productId: other.id } } } });
    await t.prisma.bagLine.update({ where: { id: lateLine.id }, data: { heldUntil: inMinutes(-1), firstHeldAt: inMinutes(-31) } });
    const over = (await t.anonymous.post('/api/store/bag/hold').set('X-Bag', late).expect(200)).body as StoreBag;
    expect(shown(over)).toMatchObject({ state: 'notHeld', holdable: false });
    expect(over.heldUntil).toBeNull();
  });

  it('shows a hoodie taken off sale as gone, with nothing of it', async () => {
    const { id, slug } = await hoodie('Sweat Retiré');
    const bag = secret();
    await add(bag, slug).expect(200);
    await t.prisma.product.update({ where: { id }, data: { status: 'draft' } });
    const answer = await read(bag);
    expect(answer.lines[0]).toEqual({ id: expect.any(String), quantity: 1, state: 'gone' });
    expect(JSON.stringify(answer)).not.toContain('Retiré');
    expect(answer.subtotalMillimes).toBe(0);
  });

  it("shows today's price", async () => {
    const { id, slug } = await hoodie('Sweat');
    const bag = secret();
    await add(bag, slug).expect(200);
    await t.prisma.product.update({ where: { id }, data: { priceMillimes: 99_500 } });
    expect(shown(await read(bag)).priceMillimes).toBe(99_500);
  });

  it("never changes the team's stock numbers", async () => {
    const { id, slug } = await hoodie('Sweat', 4);
    const bag = secret();
    await add(bag, slug).expect(200);
    await add(bag, slug).expect(200);
    await t.anonymous.post('/api/store/bag/hold').set('X-Bag', bag).expect(200);
    const variant = await t.prisma.variant.findFirstOrThrow({ where: { productColour: { productId: id } } });
    expect(variant.stock).toBe(4);
  });

  it('deletes bags unchanged for 30 days', async () => {
    const { slug } = await hoodie('Sweat');
    const old = secret();
    await add(old, slug).expect(200);
    await t.prisma.$executeRaw`UPDATE "Bag" SET "updatedAt" = now() - interval '31 days'`;
    await add(secret(), slug).expect(200);
    await t.anonymous.get('/api/store/bag').set('X-Bag', old).expect(404);
  });

  it('limits the holding actions of one connection', async () => {
    const { slug } = await hoodie('Sweat', 500);
    for (let request = 0; request < 60; request += 1) await add(secret(), slug).expect(200);
    await add(secret(), slug).expect(429);
  });
});
