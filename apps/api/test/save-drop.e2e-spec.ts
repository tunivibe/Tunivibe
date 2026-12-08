import { randomUUID } from 'node:crypto';
import type { CreateDropInput, DropDetail, ProductDetail, UpdateDropInput } from '@tunivibe/schemas';
import { onSale } from '../src/drops/release.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { makeProduct, updateBody as hoodieBody } from './helpers/products.js';

const url = '/api/admin/drops';
const hoodies = '/api/admin/products';
const DAY = 24 * 60;
const tomorrow = minutes(DAY).toISOString();

describe('Drops: saving (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  const createBody = (overrides: Partial<CreateDropInput> = {}): CreateDropInput => ({
    id: randomUUID(), saveId: randomUUID(), hides: [],
    name: 'Drop 002', introFr: '', introEn: '', releaseAt: null, announced: false, productIds: [],
    ...overrides,
  });
  const updateBody = (drop: DropDetail, overrides: Partial<UpdateDropInput> = {}): UpdateDropInput => ({
    saveId: randomUUID(), hides: [], version: drop.version, out: drop.outAt !== null,
    name: drop.name, introFr: drop.introFr, introEn: drop.introEn, releaseAt: drop.releaseAt, announced: drop.announced,
    productIds: drop.hoodies.map((hoodie) => hoodie.id),
    ...overrides,
  });
  const create = async (overrides: Partial<CreateDropInput> = {}) => (await t.agent.post(url).send(createBody(overrides)).expect(201)).body as DropDetail;
  const save = (drop: DropDetail, overrides: Partial<UpdateDropInput> = {}) => t.agent.put(`${url}/${drop.id}`).send(updateBody(drop, overrides));
  const read = async (id: string) => (await t.agent.get(`${url}/${id}`).expect(200)).body as DropDetail;
  /** A drop written into the database, as its page reads it */
  const made = async (...args: Parameters<typeof makeDrop> extends [unknown, ...infer Rest] ? Rest : never) => read(await makeDrop(t.prisma, ...args));

  /** A hoodie with everything it needs to be online */
  const hoodie = (name: string, status: 'live' | 'draft' = 'live') =>
    makeProduct(t.prisma, {
      name, status, priceMillimes: 89000, summary: 'Un hoodie.', firstLiveAt: null, slug: null,
      colours: [{ name: 'Noir', stock: { s: 5, m: 5, l: 5, xl: 5 }, photos: 1 }],
    });
  const product = (id: string) => t.prisma.product.findUniqueOrThrow({ where: { id } });
  const stored = (id: string) => t.prisma.drop.findUniqueOrThrow({ where: { id } });
  const isOnSale = async (id: string) => (await t.prisma.product.count({ where: { id, ...onSale(new Date()) } })) === 1;
  const names = (drop: DropDetail) => drop.hoodies.map((one) => one.name);
  const readHoodie = async (id: string) => (await t.agent.get(`${hoodies}/${id}`).expect(200)).body as ProductDetail;

  describe('the fields', () => {
    it('creates a drop with its hoodies in order, then changes everything', async () => {
      const [a, b, c] = [await hoodie('a', 'draft'), await hoodie('b', 'draft'), await hoodie('c', 'draft')];
      const body = createBody({ name: '  Drop 002 ', introFr: 'La nuit.', introEn: 'The night.', releaseAt: tomorrow, announced: true, productIds: [c, a] });
      const { body: created } = await t.agent.post(url).send(body).expect(201);
      expect(created).toMatchObject({
        id: body.id, name: 'Drop 002', introFr: 'La nuit.', introEn: 'The night.', releaseAt: tomorrow, announced: true,
        version: 1, recentSaveIds: [body.saveId], status: 'planned', outAt: null,
      });
      expect(names(created)).toEqual(['c', 'a']);

      const { body: changed } = await save(created, { name: 'Drop 003', introFr: '', introEn: '', releaseAt: null, announced: false, productIds: [a, b, c] }).expect(200);
      expect(changed).toMatchObject({ name: 'Drop 003', introFr: '', introEn: '', releaseAt: null, announced: false, version: 2, status: 'undated' });
      expect(names(changed)).toEqual(['a', 'b', 'c']);
      expect(await read(created.id)).toEqual(changed);
      // Being added or moved doesn't disturb a colleague who has the hoodie open
      for (const id of [a, b, c]) expect(await product(id)).toMatchObject({ version: 1 });
    });

    it('refuses a name that is taken, whatever its capitals or accents', async () => {
      const first = await create({ name: 'Été' });
      const second = await create({ name: 'Hiver' });
      const taken = { reason: 'taken' };
      expect((await t.agent.post(url).send(createBody({ name: ' ETE ' })).expect(409)).body).toEqual(taken);
      expect((await save(second, { name: 'ete' }).expect(409)).body).toEqual(taken);
      await save(first, { name: 'ÉTÉ' }).expect(200);
      expect(await t.prisma.drop.count()).toBe(2);
    });

    it('gives the name to one of two drops created at the same moment', async () => {
      const answers = await Promise.all([t.agent.post(url).send(createBody()), t.agent.post(url).send(createBody())]);
      expect(answers.map((answer) => answer.status).sort((a, b) => a - b)).toEqual([201, 409]);
      expect(answers.find((answer) => answer.status === 409)!.body).toEqual({ reason: 'taken' });
    });

    it('refuses the minute of another drop, and names it', async () => {
      await create({ name: 'Drop 003', releaseAt: tomorrow });
      const drop = await create();
      const sameTime = { reason: 'sameTime', drop: 'Drop 003' };
      expect((await save(drop, { releaseAt: tomorrow }).expect(409)).body).toEqual(sameTime);
      expect((await t.agent.post(url).send(createBody({ name: 'Drop 004', releaseAt: tomorrow })).expect(409)).body).toEqual(sameTime);
      expect(await t.prisma.drop.count()).toBe(2);
    });

    it('refuses a date that has passed, but keeps one that was already there', async () => {
      const past = minutes(-5).toISOString();
      const issues = [{ path: 'releaseAt', message: 'Choisis une date à venir.' }];
      expect((await t.agent.post(url).send(createBody({ releaseAt: past })).expect(400)).body.issues).toEqual(issues);
      const waiting = await made({ name: 'Drop 001', releaseAt: minutes(-60) });
      expect((await save(waiting, { releaseAt: past }).expect(400)).body.issues).toEqual(issues);
      expect((await save(waiting, { name: 'Autre nom' }).expect(200)).body).toMatchObject({ name: 'Autre nom', status: 'waiting' });
    });

    it('never changes the date of a drop that is out', async () => {
      const drop = await made({ releaseAt: minutes(-60), hoodies: [await hoodie('a')] });
      await save(drop, { releaseAt: tomorrow }).expect(400);
      await save(drop, { releaseAt: null }).expect(400);
      expect((await save(drop, { introFr: 'Sorti.' }).expect(200)).body).toMatchObject({ introFr: 'Sorti.', status: 'live', outAt: minutes(-60).toISOString() });
    });
  });

  describe('leaving a drop', () => {
    it('puts a hoodie back in draft when the drop is not out', async () => {
      const [ready, draft, kept] = [await hoodie('prêt'), await hoodie('brouillon', 'draft'), await hoodie('gardé')];
      const drop = await made({ releaseAt: minutes(DAY), hoodies: [ready, draft, kept] });
      const opened = [await readHoodie(ready), await readHoodie(draft)];
      expect(names((await save(drop, { productIds: [kept] }).expect(200)).body)).toEqual(['gardé']);

      for (const id of [ready, draft]) expect(await product(id)).toMatchObject({ status: 'draft', dropId: null, dropPosition: null, version: 2 });
      expect(await product(kept)).toMatchObject({ status: 'live', version: 1, dropPosition: 0 });
      // Their pages were opened when they were hidden: saving them must not put them on sale
      for (const page of opened) {
        expect((await t.agent.put(`${hoodies}/${page.id}`).send(hoodieBody(page, { status: 'live' })).expect(409)).body).toEqual({ reason: 'changed' });
        expect(await isOnSale(page.id)).toBe(false);
      }
    });

    it('leaves a hoodie on sale when the drop is out', async () => {
      const [leaves, stays] = [await hoodie('part'), await hoodie('reste')];
      const drop = await made({ releaseAt: minutes(-60), hoodies: [leaves, stays] });
      await save(drop, { productIds: [stays] }).expect(200);
      expect(await product(leaves)).toMatchObject({ status: 'live', dropId: null, version: 1, firstLiveAt: minutes(-60) });
      expect(await isOnSale(leaves)).toBe(true);
    });

    it('keeps a drop out after its last hoodie left, and shows the previous one again', async () => {
      const previous = await made({ name: 'Drop 001', releaseAt: minutes(-30 * DAY), hoodies: [await hoodie('a')] });
      const drop = await made({ name: 'Drop 002', releaseAt: minutes(-60), hoodies: [await hoodie('b')] });
      expect([previous.status, drop.status]).toEqual(['live', 'live']);
      expect((await read(previous.id)).status).toBe('ended');
      expect((await save(drop, { productIds: [] }).expect(200)).body).toMatchObject({ status: 'ended', outAt: minutes(-60).toISOString() });
      expect((await stored(drop.id)).releasedAt).toEqual(minutes(-60));
      expect((await read(previous.id)).status).toBe('live');
    });
  });

  describe('the release', () => {
    it('refuses when the drop came out meanwhile, and saves nothing', async () => {
      const [faulty, other] = [await hoodie('abîmé'), await hoodie('autre')];
      const drop = await made({ name: 'Drop 002', releaseAt: minutes(DAY), hoodies: [faulty, other] });
      await t.prisma.drop.update({ where: { id: drop.id }, data: { releaseAt: minutes(-1) } });
      expect((await save(drop, { releaseAt: minutes(-1).toISOString(), productIds: [other], name: 'Autre' }).expect(409)).body).toEqual({ reason: 'out' });
      expect(await read(drop.id)).toMatchObject({ name: 'Drop 002', version: 1, status: 'live' });
      expect(await product(faulty)).toMatchObject({ dropId: drop.id, status: 'live' });

      // Once the page knows, the same changes are saved, with their new meaning
      const now = await read(drop.id);
      await save(now, { productIds: [other] }).expect(200);
      expect(await isOnSale(faulty)).toBe(true);
    });

    it('brings a waiting drop out when a hoodie online joins it', async () => {
      const previous = await made({ name: 'Drop 001', releaseAt: minutes(-30 * DAY), hoodies: [await hoodie('a')] });
      const waiting = await made({ name: 'Drop 002', releaseAt: minutes(-60), hoodies: [await hoodie('b', 'draft')] });
      expect(waiting.status).toBe('waiting');
      const added = await hoodie('c');
      const from = Date.now();
      const { body } = await save(waiting, { productIds: [...waiting.hoodies.map((one) => one.id), added] }).expect(200);
      expect(body.status).toBe('live');
      expect(new Date(body.outAt).getTime()).toBeGreaterThanOrEqual(from);
      expect((await product(added)).firstLiveAt).toEqual((await stored(waiting.id)).releasedAt);
      expect((await read(previous.id)).status).toBe('ended');
    });

    it('asks before hiding a hoodie that is on sale', async () => {
      const [sold, draft] = [await hoodie('en vente'), await hoodie('brouillon', 'draft')];
      await t.prisma.product.update({ where: { id: sold }, data: { firstLiveAt: minutes(-500) } });
      const drop = await create({ releaseAt: tomorrow });
      expect((await save(drop, { productIds: [draft, sold] }).expect(409)).body).toEqual({ reason: 'onSale', productIds: [sold] });
      expect((await read(drop.id)).hoodies).toEqual([]);
      expect(await isOnSale(sold)).toBe(true);

      const { body } = await save(drop, { productIds: [draft, sold], hides: [sold] }).expect(200);
      expect(body.hoodies.map((one: { status: string }) => one.status)).toEqual(['draft', 'ready']);
      expect(await isOnSale(sold)).toBe(false);
      expect((await product(sold)).firstLiveAt).toEqual(minutes(-500));
      // It is hidden already: the next save has nothing to ask
      await save(body, { name: 'Autre' }).expect(200);
    });

    it('asks when creating a drop too, also without a date', async () => {
      const sold = await hoodie('en vente');
      expect((await t.agent.post(url).send(createBody({ productIds: [sold] })).expect(409)).body).toEqual({ reason: 'onSale', productIds: [sold] });
      expect(await t.prisma.drop.count()).toBe(0);
    });

    it('asks nothing when the drop is out: the hoodie stays on sale', async () => {
      const [one, sold] = [await hoodie('a'), await hoodie('en vente')];
      const drop = await made({ releaseAt: minutes(-60), hoodies: [one] });
      await save(drop, { productIds: [sold, one] }).expect(200);
      expect(await isOnSale(sold)).toBe(true);
    });

    it('asks again when the date of a waiting drop moves to later', async () => {
      const sold = await hoodie('en vente');
      const waiting = await made({ releaseAt: minutes(-60) });
      expect((await save(waiting, { releaseAt: tomorrow, productIds: [sold] }).expect(409)).body).toEqual({ reason: 'onSale', productIds: [sold] });
    });
  });

  describe('two people at once', () => {
    it('refuses a save from an older version', async () => {
      const drop = await create();
      await save(drop, { introFr: 'La sienne.' }).expect(200);
      expect((await save(drop, { introFr: 'La mienne.' }).expect(409)).body).toEqual({ reason: 'changed' });
      expect(await read(drop.id)).toMatchObject({ introFr: 'La sienne.', version: 2 });
    });

    it('says when the drop was deleted meanwhile', async () => {
      const drop = await create();
      await t.agent.delete(`${url}/${drop.id}`).expect(204);
      await save(drop).expect(404);
    });

    it('names the hoodies that were deleted, or that are in another drop', async () => {
      const [gone, elsewhere, fine] = [await hoodie('a', 'draft'), await hoodie('b', 'draft'), await hoodie('c', 'draft')];
      await create({ name: 'Drop 003', productIds: [elsewhere] });
      const drop = await create({ productIds: [gone] });
      await t.agent.delete(`${hoodies}/${gone}`).expect(204);
      expect((await save(drop, { productIds: [gone, fine] }).expect(409)).body).toEqual({ reason: 'missing', productIds: [gone] });
      expect((await save(drop, { productIds: [fine, elsewhere] }).expect(409)).body).toEqual({ reason: 'elsewhere', hoodies: [{ id: elsewhere, drop: 'Drop 003' }] });
      expect((await read(drop.id)).hoodies).toEqual([]);
    });

    it('gives a hoodie to one drop only when two take it at the same moment', async () => {
      for (let round = 0; round < 5; round++) {
        const both = [await hoodie('a', 'draft'), await hoodie('b', 'draft')];
        const [one, two] = [await create({ name: `Un ${round}` }), await create({ name: `Deux ${round}` })];
        const answers = await Promise.all([save(one, { productIds: both }), save(two, { productIds: both.toReversed() })]);
        expect(answers.map((answer) => answer.status).sort((a, b) => a - b)).toEqual([200, 409]);
        expect(answers.find((answer) => answer.status === 409)!.body.reason).toBe('elsewhere');
      }
    });

    it('never puts a hoodie on sale that leaves its drop while it is being saved', async () => {
      for (let round = 0; round < 10; round++) {
        const id = await hoodie('a');
        const drop = await made({ releaseAt: minutes(DAY + round), hoodies: [id] });
        const page = await readHoodie(id);
        const [left, saved] = await Promise.all([save(drop, { productIds: [] }), t.agent.put(`${hoodies}/${id}`).send(hoodieBody(page, { name: 'Autre nom' }))]);
        expect(left.status).toBe(200);
        expect([200, 409]).toContain(saved.status);
        expect(await isOnSale(id)).toBe(false);
      }
    });

    it('asks, or hides it, when a hoodie joins a drop while it goes online', async () => {
      for (let round = 0; round < 10; round++) {
        const id = await hoodie('a', 'draft');
        const drop = await made({ releaseAt: minutes(DAY + round) });
        const page = await readHoodie(id);
        const [joined, saved] = await Promise.all([save(drop, { productIds: [id] }), t.agent.put(`${hoodies}/${id}`).send(hoodieBody(page, { status: 'live' }))]);
        expect(saved.status).toBe(200);
        // Online first: the drop's save asks. In the drop first: online, but hidden
        if (joined.status === 409) expect(joined.body).toEqual({ reason: 'onSale', productIds: [id] });
        else expect(joined.status).toBe(200);
        expect(await isOnSale(id)).toBe(joined.status === 409);
        expect((await product(id)).firstLiveAt !== null).toBe(joined.status === 409);
      }
    });
  });

  describe('the same save received twice', () => {
    it('creates one drop, even when both arrive at the same moment', async () => {
      const body = createBody({ productIds: [await hoodie('a', 'draft')] });
      const [a, b] = await Promise.all([t.agent.post(url).send(body), t.agent.post(url).send(body)]);
      expect([a.status, b.status]).toEqual([201, 201]);
      expect(a.body).toEqual(b.body);
      expect(await t.prisma.drop.count()).toBe(1);
    });

    it('applies a change once, and recognises it after others', async () => {
      const drop = await create();
      const body = updateBody(drop, { introFr: 'Une fois.' });
      const [a, b] = await Promise.all([t.agent.put(`${url}/${drop.id}`).send(body), t.agent.put(`${url}/${drop.id}`).send(body)]);
      expect([a.status, b.status, a.body.version, b.body.version]).toEqual([200, 200, 2, 2]);
      const next = (await save(a.body, { introFr: 'Après.' }).expect(200)).body as DropDetail;
      expect((await t.agent.put(`${url}/${drop.id}`).send(body).expect(200)).body).toEqual(next);
    });

    it('refuses to create over a drop that already exists', async () => {
      const drop = await create();
      expect((await t.agent.post(url).send(createBody({ id: drop.id, name: 'Autre' })).expect(409)).body).toEqual({ reason: 'changed' });
    });

    it('remembers the last 10 saves', async () => {
      let drop = await create();
      for (let i = 0; i < 11; i++) drop = (await save(drop, { introFr: `${i}` }).expect(200)).body;
      expect(drop.recentSaveIds).toHaveLength(10);
    });
  });
});
