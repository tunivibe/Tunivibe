import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import type { CreateProductInput, ProductDetail, Size, StockChange, UpdateProductInput } from '@tunivibe/schemas';
import { ENV, type Env } from '../src/config/env.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { jpeg } from './helpers/images.js';
import { colour } from './helpers/products.js';

const url = '/api/admin/products';

describe('Hoodies: saving (e2e)', () => {
  let t: TestApp;
  let noir: string;
  let blanc: string;

  beforeEach(async () => {
    t = await createTestApp();
    noir = await colour(t.prisma, 'Noir');
    blanc = await colour(t.prisma, 'Blanc');
  });

  afterEach(async () => {
    await t.app.close();
  });

  /** A photo row that belongs to no hoodie yet; its files don't matter here. */
  async function photo(): Promise<string> {
    return (await t.prisma.photo.create({ data: { id: randomUUID(), width: 1200, height: 1600 } })).id;
  }

  const createBody = (overrides: Partial<CreateProductInput> = {}): CreateProductInput => ({
    id: randomUUID(), saveId: randomUUID(), stock: [],
    name: 'Test', priceMillimes: null, audience: 'unisex', status: 'draft', line: null, lineSource: '',
    summary: '', description: '', fit: '', care: '', sizes: ['s', 'm', 'l', 'xl'], colours: [],
    ...overrides,
  });

  const updateBody = (detail: ProductDetail, overrides: Partial<UpdateProductInput> = {}): UpdateProductInput => ({
    saveId: randomUUID(), version: detail.version, stock: [],
    name: detail.name, priceMillimes: detail.priceMillimes, audience: detail.audience, status: detail.status,
    line: detail.line, lineSource: detail.lineSource, summary: detail.summary, description: detail.description,
    fit: detail.fit, care: detail.care, sizes: detail.sizes,
    colours: detail.colours.map((entry) => ({ colourId: entry.colour.id, photoIds: entry.photos.map((one) => one.id) })),
    ...overrides,
  });

  const change = (colourId: string, size: Size, was: number | null, now: number | null): StockChange => ({ colourId, size, was, now });
  const everySize = (colourId: string, pieces: number) => (['s', 'm', 'l', 'xl'] as const).map((size) => change(colourId, size, null, pieces));

  async function create(overrides: Partial<CreateProductInput> = {}): Promise<ProductDetail> {
    return (await t.agent.post(url).send(createBody(overrides)).expect(201)).body as ProductDetail;
  }

  /** An online hoodie in black and white, 8 pieces in each size. */
  async function online(overrides: Partial<CreateProductInput> = {}): Promise<ProductDetail> {
    return create({
      status: 'live', priceMillimes: 89000, summary: 'Un hoodie.',
      colours: [{ colourId: noir, photoIds: [await photo()] }, { colourId: blanc, photoIds: [await photo()] }],
      stock: [...everySize(noir, 8), ...everySize(blanc, 8)],
      ...overrides,
    });
  }

  const save = (detail: ProductDetail, overrides: Partial<UpdateProductInput> = {}) =>
    t.agent.put(`${url}/${detail.id}`).send(updateBody(detail, overrides));
  const read = async (id: string) => (await t.agent.get(`${url}/${id}`).expect(200)).body as ProductDetail;
  const variantOf = (id: string, colourId: string, size: Size) =>
    t.prisma.variant.findFirstOrThrow({ where: { size, productColour: { productId: id, colourId } } });
  /** What the checkout will do: one piece less, without touching the hoodie itself. */
  const sell = async (id: string, colourId: string, size: Size) =>
    t.prisma.variant.update({ where: { id: (await variantOf(id, colourId, size)).id }, data: { stock: { decrement: 1 } } });

  describe('texts and status', () => {
    it('saves a draft with only a name', async () => {
      const id = randomUUID();
      const saveId = randomUUID();
      const detail = await create({ id, saveId, name: '  Été  ' });
      expect(detail).toMatchObject({ id, name: 'Été', slug: null, version: 1, firstLiveAt: null, recentSaveIds: [saveId], colours: [] });
      expect((await t.agent.get(url).query({ search: 'ete' })).body.total).toBe(1);
    });

    it('saves every field, and finds the hoodie under its new name', async () => {
      const draft = await create();
      const fields = {
        name: 'Nuit', priceMillimes: 89500, audience: 'women', line: 'Ma phrase', lineSource: 'La rue', summary: 'Court.',
        description: 'Coton.', fit: 'Large.', care: 'À froid.', sizes: ['xs', 'm'],
      } as const;
      const { body } = await save(draft, { ...fields, sizes: [...fields.sizes] }).expect(200);
      expect(body).toMatchObject({ ...fields, version: 2 });
      expect(await read(draft.id)).toEqual(body);
      expect((await t.agent.get(url).query({ search: 'ma phrase' })).body.total).toBe(1);
      expect((await t.agent.get(url).query({ search: 'test' })).body.total).toBe(0);
    });

    it('refuses to go online when something is missing, and saves nothing', async () => {
      const draft = await create({ colours: [{ colourId: noir, photoIds: [] }] });
      const res = await save(draft, { status: 'live', name: 'Autre' }).expect(400);
      expect(res.body.issues.map((issue: { path: string }) => issue.path).sort()).toEqual(['colours.0.photoIds', 'priceMillimes', 'summary']);
      expect(await read(draft.id)).toEqual(draft);
    });

    it('gives an address the first time online, and keeps it after a rename', async () => {
      const first = await online({ name: 'Été à La Marsa' });
      expect(first.slug).toBe('ete-a-la-marsa');
      expect(first.firstLiveAt).not.toBeNull();
      expect((await online({ name: 'Été à la Marsa !' })).slug).toBe('ete-a-la-marsa-2');

      const renamed = (await save(first, { name: 'Hiver', status: 'draft' }).expect(200)).body as ProductDetail;
      const again = (await save(renamed, { status: 'live' }).expect(200)).body as ProductDetail;
      expect([again.slug, again.firstLiveAt]).toEqual([first.slug, first.firstLiveAt]);
    });

    it('gives an address to a name without Latin letters', async () => {
      expect((await online({ name: 'عفسة' })).slug).toBe('hoodie');
      expect((await online({ name: '🔥' })).slug).toBe('hoodie-2');
    });

    it('gives different addresses to two hoodies going online at the same moment', async () => {
      const [a, b, c] = await Promise.all([online({ name: 'Nuit' }), online({ name: 'Nuit' }), online({ name: 'Nuit' })]);
      expect([a, b, c].map((one) => String(one.slug)).sort()).toEqual(['nuit', 'nuit-2', 'nuit-3']);
    });

    it('says when the hoodie was deleted meanwhile', async () => {
      const draft = await create();
      await t.agent.delete(`${url}/${draft.id}`).expect(204);
      await save(draft, { name: 'Trop tard' }).expect(404);
    });
  });

  describe('two people at once', () => {
    it('refuses a save from an older version', async () => {
      const opened = await create();
      await save(opened, { name: 'Le premier' }).expect(200);
      const late = await save(opened, { name: 'Le second' }).expect(409);
      expect(late.body).toEqual({ reason: 'changed' });
      expect((await read(opened.id)).name).toBe('Le premier');
    });

    it('lets only one of two saves from the same version win', async () => {
      const opened = await create();
      const answers = await Promise.all([save(opened, { name: 'A' }), save(opened, { name: 'B' })]);
      expect(answers.map((answer) => answer.status).sort((a, b) => a - b)).toEqual([200, 409]);
    });

    it('lets a colleague change the stock without blocking a text', async () => {
      const opened = await online();
      const stockOnly = (await save(opened, { stock: [change(noir, 'm', 8, 20)] }).expect(200)).body as ProductDetail;
      expect(stockOnly.version).toBe(opened.version);
      const { body } = await save(opened, { name: 'Nouveau nom' }).expect(200);
      expect([body.name, body.version, body.colours[0].stock.m]).toEqual(['Nouveau nom', opened.version + 1, 20]);
    });

    it('keeps the version when nothing changed', async () => {
      const opened = await online();
      expect(((await save(opened).expect(200)).body as ProductDetail).version).toBe(opened.version);
    });
  });

  describe('stock', () => {
    it('starts at 0 in a new colour or size without a number', async () => {
      const draft = await create({ colours: [{ colourId: noir, photoIds: [] }], stock: [change(noir, 'm', null, 5)] });
      expect(draft.colours[0]!.stock).toEqual({ s: 0, m: 5, l: 0, xl: 0 });
    });

    it('keeps a sale made in another size', async () => {
      const opened = await online();
      await sell(opened.id, noir, 'm');
      const { body } = await save(opened, { stock: [change(noir, 'l', 8, 10)] }).expect(200);
      expect(body.colours[0].stock).toEqual({ s: 8, m: 7, l: 10, xl: 8 });
    });

    it('refuses a number that moved, says what is left, and saves nothing', async () => {
      const opened = await online();
      await sell(opened.id, noir, 'm');
      const res = await save(opened, { name: 'Autre', stock: [change(noir, 'm', 8, 20), change(noir, 'l', 8, 10)] }).expect(409);
      expect(res.body).toEqual({ reason: 'stock', current: [{ colourId: noir, size: 'm', stock: 7 }] });
      const after = await read(opened.id);
      expect([after.name, after.colours[0]!.stock.l]).toEqual([opened.name, 8]);
    });

    it('never loses a sale made during the save itself', async () => {
      const opened = await online();
      const variant = await variantOf(opened.id, noir, 'm');
      for (let round = 0; round < 10; round++) {
        await t.prisma.variant.update({ where: { id: variant.id }, data: { stock: 8 } });
        const [answer] = await Promise.all([save(opened, { stock: [change(noir, 'm', 8, 20)] }), sell(opened.id, noir, 'm')]);
        const { stock } = await t.prisma.variant.findUniqueOrThrow({ where: { id: variant.id } });
        // Either the sale came first and the save was refused, or it came after and was counted
        expect([answer.status, stock]).toEqual(answer.status === 200 ? [200, 19] : [409, 7]);
      }
    });

    it('removes a colour and a size with their numbers', async () => {
      const opened = await online();
      const { body } = await save(opened, {
        sizes: ['s', 'm', 'l'],
        colours: [{ colourId: noir, photoIds: opened.colours[0]!.photos.map((one) => one.id) }],
        stock: [change(noir, 'xl', 8, null), ...(['s', 'm', 'l', 'xl'] as const).map((size) => change(blanc, size, 8, null))],
      }).expect(200);
      expect(body.colours).toHaveLength(1);
      expect(body.colours[0].stock).toEqual({ s: 8, m: 8, l: 8 });
      expect(await t.prisma.variant.count()).toBe(3);
    });

    it('refuses to remove a colour that just received stock', async () => {
      const opened = await create({ colours: [{ colourId: noir, photoIds: [] }], sizes: ['m'] });
      await save(opened, { stock: [change(noir, 'm', 0, 12)] }).expect(200);
      const res = await save(opened, { colours: [], stock: [change(noir, 'm', 0, null)] }).expect(409);
      expect(res.body).toEqual({ reason: 'stock', current: [{ colourId: noir, size: 'm', stock: 12 }] });
      expect((await read(opened.id)).colours).toHaveLength(1);
    });

    it('refuses to drop a size or a colour whose numbers were not given', async () => {
      const opened = await online();
      const res = await save(opened, { sizes: ['s', 'm', 'l'] }).expect(409);
      expect(res.body).toEqual({
        reason: 'stock',
        current: [{ colourId: noir, size: 'xl', stock: 8 }, { colourId: blanc, size: 'xl', stock: 8 }],
      });
    });

    it('refuses a number for a colour or size the hoodie does not have', async () => {
      const opened = await create({ colours: [{ colourId: noir, photoIds: [] }], sizes: ['m'] });
      const res = await save(opened, { stock: [change(blanc, 'm', 3, 5)] }).expect(409);
      expect(res.body).toEqual({ reason: 'stock', current: [{ colourId: blanc, size: 'm', stock: null }] });
    });
  });

  describe('colours and photos', () => {
    it('keeps the photos and stock of colours that only moved', async () => {
      const opened = await online();
      const reversed = updateBody(opened).colours.toReversed();
      const { body } = await save(opened, { colours: reversed }).expect(200);
      expect(body.colours).toEqual(opened.colours.toReversed());
      expect(body.version).toBe(opened.version + 1);
    });

    it('keeps the order of the photos and moves one to another colour', async () => {
      const opened = await online();
      const [a] = opened.colours[0]!.photos.map((one) => one.id);
      const [b] = opened.colours[1]!.photos.map((one) => one.id);
      const c = await photo();
      const { body } = await save(opened, { colours: [{ colourId: noir, photoIds: [c, b!, a!] }, { colourId: blanc, photoIds: [await photo()] }] }).expect(200);
      expect(body.colours[0].photos.map((one: { id: string }) => one.id)).toEqual([c, b, a]);
    });

    it('deletes the removed photos and their files, only after saving', async () => {
      const dir = t.app.get<Env>(ENV).photosDir;
      const send = async () => (await t.agent.post('/api/admin/photos').attach('photo', await jpeg(), 'a.jpg')).body.id as string;
      const [kept, removed] = [await send(), await send()];
      const opened = await create({ colours: [{ colourId: noir, photoIds: [kept, removed] }] });
      const onlyKept = { colours: [{ colourId: noir, photoIds: [kept] }] };
      await save({ ...opened, version: 99 }, onlyKept).expect(409);
      expect(await readdir(dir)).toHaveLength(8);
      await save(opened, onlyKept).expect(200);
      expect((await readdir(dir)).every((name) => name.startsWith(kept))).toBe(true);
      expect(await t.prisma.photo.count()).toBe(1);
    });

    it('deletes the photos of a removed colour', async () => {
      const opened = await create({ sizes: ['m'], colours: [{ colourId: noir, photoIds: [await photo()] }] });
      await save(opened, { colours: [], stock: [change(noir, 'm', 0, null)] }).expect(200);
      expect(await t.prisma.photo.count()).toBe(0);
    });

    it('names the photos and colours that no longer exist', async () => {
      const opened = await create();
      const [goneColour, gonePhoto] = [randomUUID(), randomUUID()];
      const res = await save(opened, {
        colours: [{ colourId: noir, photoIds: [gonePhoto, await photo()] }, { colourId: goneColour, photoIds: [] }],
      }).expect(409);
      expect(res.body).toEqual({ reason: 'missing', photoIds: [gonePhoto], colourIds: [goneColour] });
      expect((await read(opened.id)).colours).toEqual([]);
    });

    it("refuses another hoodie's photo", async () => {
      const other = await online();
      const stolen = other.colours[0]!.photos[0]!.id;
      const opened = await create();
      const res = await save(opened, { colours: [{ colourId: noir, photoIds: [stolen] }] }).expect(409);
      expect(res.body).toEqual({ reason: 'missing', photoIds: [stolen], colourIds: [] });
      expect(await read(other.id)).toEqual(other);
    });
  });

  describe('the same save twice', () => {
    it('creates one hoodie, even when both arrive at the same moment', async () => {
      const body = createBody({ colours: [{ colourId: noir, photoIds: [await photo()] }], stock: everySize(noir, 3) });
      const [a, b] = await Promise.all([t.agent.post(url).send(body), t.agent.post(url).send(body)]);
      expect([a.status, b.status]).toEqual([201, 201]);
      expect(a.body).toEqual(b.body);
      expect(await t.prisma.product.count()).toBe(1);
    });

    it('applies a change once', async () => {
      const opened = await online();
      const body = updateBody(opened, { name: 'Nuit', stock: [change(noir, 'm', 8, 20)] });
      const [a, b] = await Promise.all([t.agent.put(`${url}/${opened.id}`).send(body), t.agent.put(`${url}/${opened.id}`).send(body)]);
      expect([a.status, b.status, a.body.version, b.body.version]).toEqual([200, 200, 2, 2]);
    });

    it('recognises it after a colleague saved stock in between', async () => {
      const opened = await online();
      const body = updateBody(opened, { name: 'Nuit' });
      const saved = (await t.agent.put(`${url}/${opened.id}`).send(body).expect(200)).body as ProductDetail;
      await save(saved, { stock: [change(noir, 'm', 8, 20)] }).expect(200);
      const again = await t.agent.put(`${url}/${opened.id}`).send(body).expect(200);
      expect([again.body.name, again.body.colours[0].stock.m]).toEqual(['Nuit', 20]);
    });

    it('remembers the last 10 saves', async () => {
      const opened = await create();
      for (let i = 0; i < 12; i++) await save(opened).expect(200);
      expect((await read(opened.id)).recentSaveIds).toHaveLength(10);
    });

    it('refuses to create over a hoodie that already exists', async () => {
      const existing = await create();
      const res = await t.agent.post(url).send(createBody({ id: existing.id, name: 'Autre' })).expect(409);
      expect(res.body).toEqual({ reason: 'changed' });
      expect((await read(existing.id)).name).toBe('Test');
    });
  });

  describe('in a drop', () => {
    /** An unfinished hoodie that has everything to go online, in a drop */
    async function draftIn(drop: Parameters<typeof makeDrop>[1], others: string[] = []) {
      const draft = await online({ status: 'draft' });
      const id = await makeDrop(t.prisma, { ...drop, hoodies: [draft.id, ...others] });
      return { draft, drop: () => t.prisma.drop.findUniqueOrThrow({ where: { id } }) };
    }
    /** Between the start of the test and now: the moment of the save, not a planned one */
    const start = () => {
      const from = Date.now();
      return (moment: Date | string | null | undefined) => {
        const at = new Date(moment!).getTime();
        expect(at).toBeGreaterThanOrEqual(from);
        expect(at).toBeLessThanOrEqual(Date.now());
      };
    };

    it('gives a ready hoodie its address, but no date online', async () => {
      const { draft, drop } = await draftIn({ releaseAt: minutes(60) });
      const { body } = await save(draft, { status: 'live' }).expect(200);
      expect(body).toMatchObject({ slug: 'test', firstLiveAt: null, drop: { state: 'planned' } });
      expect((await drop()).releasedAt).toBeNull();
    });

    it('brings a waiting drop out when one of its hoodies goes online', async () => {
      const { draft, drop } = await draftIn({ releaseAt: minutes(-60) });
      const isNow = start();
      const { body } = await save(draft, { status: 'live' }).expect(200);
      isNow(body.firstLiveAt);
      isNow((await drop()).releasedAt);
      expect(body.drop.state).toBe('out');
    });

    it('remembers that a drop came out when its last hoodie online goes back to draft', async () => {
      const { draft: hoodie, drop } = await draftIn({ releaseAt: minutes(-60) });
      await t.prisma.product.update({ where: { id: hoodie.id }, data: { status: 'live', slug: 'test' } });
      const { body } = await save(hoodie, { status: 'draft' }).expect(200);
      expect((await drop()).releasedAt).toEqual(minutes(-60));
      expect(body).toMatchObject({ status: 'draft', firstLiveAt: minutes(-60).toISOString(), drop: { state: 'out' } });
    });

    it('dates a hoodie put online in a drop that is already out', async () => {
      const { draft, drop } = await draftIn({ releaseAt: minutes(-60), releasedAt: minutes(-60) });
      const isNow = start();
      isNow((await save(draft, { status: 'live' }).expect(200)).body.firstLiveAt);
      expect((await drop()).releasedAt).toEqual(minutes(-60));
    });

    it('keeps the first date of a hoodie that goes back online with another drop', async () => {
      const first = await online();
      const draft = (await save(first, { status: 'draft' }).expect(200)).body as ProductDetail;
      await makeDrop(t.prisma, { releaseAt: minutes(-60), hoodies: [draft.id] });
      expect((await save(draft, { status: 'live' }).expect(200)).body.firstLiveAt).toBe(first.firstLiveAt);
    });
  });

  it('can be deleted while a colleague is saving it', async () => {
    for (let round = 0; round < 15; round++) {
      const opened = await online({ name: `Hoodie ${round}` });
      const [saved, deleted] = await Promise.all([
        save(opened, { name: 'Autre', stock: [change(noir, 'm', 8, 20)] }),
        t.agent.delete(`${url}/${opened.id}`),
      ]);
      expect(deleted.status).toBe(204);
      expect([200, 404]).toContain(saved.status);
    }
    expect([await t.prisma.product.count(), await t.prisma.photo.count()]).toEqual([0, 0]);
  });

  it('is closed without signing in', async () => {
    await t.anonymous.post(url).send(createBody()).expect(401);
    await t.anonymous.put(`${url}/${randomUUID()}`).send({}).expect(401);
  });
});
