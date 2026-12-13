import { randomUUID } from 'node:crypto';
import type { DropDetail, DropListItem } from '@tunivibe/schemas';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { makeProduct } from './helpers/products.js';

const url = '/api/admin/drops';
const DAY = 24 * 60;

describe('Drops: reading and deleting (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  const hoodie = (name: string, status: 'live' | 'draft' = 'live') => makeProduct(t.prisma, { name, status, colours: [{ name: 'Noir', stock: { s: 5 }, photos: 1 }] });
  const list = async () => (await t.agent.get(url).expect(200)).body as DropListItem[];
  const read = async (id: string) => (await t.agent.get(`${url}/${id}`).expect(200)).body as DropDetail;
  const product = (id: string) => t.prisma.product.findUniqueOrThrow({ where: { id } });

  it('lists the drops without a date first, then the latest date first, with their status', async () => {
    expect(await list()).toEqual([]);
    const first = await makeDrop(t.prisma, { name: 'Drop 001', introFr: 'Le premier.', releaseAt: minutes(-30 * DAY), hoodies: [await hoodie('a'), await hoodie('b', 'draft')] });
    await makeDrop(t.prisma, { name: 'Drop 002', releaseAt: minutes(-DAY), hoodies: [await hoodie('c')] });
    await makeDrop(t.prisma, { name: 'Drop 003', releaseAt: minutes(-5), hoodies: [await hoodie('d', 'draft')] });
    await makeDrop(t.prisma, { name: 'Drop 004', releaseAt: minutes(DAY), announced: true, hoodies: [await hoodie('e'), await hoodie('f', 'draft'), await hoodie('g', 'draft')] });
    await makeDrop(t.prisma, { name: 'Ancien sans date', createdAt: new Date('2026-01-01') });
    await makeDrop(t.prisma, { name: 'Nouveau sans date', createdAt: new Date('2026-01-02') });

    const found = await list();
    expect(found.map(({ name, status, hoodies, drafts }) => [name, status, hoodies, drafts])).toEqual([
      ['Nouveau sans date', 'undated', 0, 0],
      ['Ancien sans date', 'undated', 0, 0],
      ['Drop 004', 'planned', 3, 2],
      ['Drop 003', 'waiting', 1, 1],
      ['Drop 002', 'live', 1, 0],
      ['Drop 001', 'ended', 2, 1],
    ]);
    const released = minutes(-30 * DAY).toISOString();
    expect(found.at(-1)).toEqual({
      id: first, name: 'Drop 001', introFr: 'Le premier.', releaseAt: released, outAt: released, announced: false, status: 'ended', hoodies: 2, drafts: 1, piecesSold: 0, piecesLeft: 10,
    });
    expect(found[2]).toMatchObject({ announced: true, outAt: null });
  });

  it('shows one drop with its hoodies in order', async () => {
    const [a, b, c] = [await hoodie('a'), await hoodie('b', 'draft'), await hoodie('c')];
    const id = await makeDrop(t.prisma, { name: 'Drop 002', introFr: 'La nuit.', introEn: 'The night.', releaseAt: minutes(DAY), announced: true, hoodies: [c, a, b] });
    const drop = await read(id);
    expect(drop).toMatchObject({
      id, name: 'Drop 002', introFr: 'La nuit.', introEn: 'The night.', releaseAt: minutes(DAY).toISOString(), announced: true,
      version: 1, recentSaveIds: [], status: 'planned', outAt: null,
    });
    expect(drop.hoodies.map(({ name, status }) => [name, status])).toEqual([['c', 'ready'], ['a', 'ready'], ['b', 'draft']]);
    expect(drop.hoodies[0]!.photo!.urls.small).toContain('-480.webp');
    expect(drop).not.toHaveProperty('nameKey');
    await t.agent.get(`${url}/${randomUUID()}`).expect(404);
    await t.agent.get(`${url}/nouveau`).expect(400);
  });

  it('deletes a drop that is not out, and keeps its hoodies in draft', async () => {
    const [ready, draft] = [await hoodie('prêt'), await hoodie('brouillon', 'draft')];
    const id = await makeDrop(t.prisma, { releaseAt: minutes(DAY), hoodies: [ready, draft] });
    await t.agent.delete(`${url}/${id}`).expect(204);
    expect(await list()).toEqual([]);
    // Their version goes up, so that a page opened before can't put them on sale by saving
    for (const one of [ready, draft]) expect(await product(one)).toMatchObject({ status: 'draft', dropId: null, dropPosition: null, version: 2 });
    await t.agent.delete(`${url}/${id}`).expect(404);
  });

  it('refuses to delete a drop that is out, even if its release was never written down', async () => {
    const one = await hoodie('en vente');
    const id = await makeDrop(t.prisma, { releaseAt: minutes(-5), hoodies: [one] });
    expect((await t.agent.delete(`${url}/${id}`).expect(409)).body).toEqual({ reason: 'out' });
    expect(await product(one)).toMatchObject({ status: 'live', dropId: id, version: 1 });
    const empty = await makeDrop(t.prisma, { releaseAt: minutes(-10), releasedAt: minutes(-10) });
    await t.agent.delete(`${url}/${empty}`).expect(409);
  });

  it('can be deleted while one of its hoodies is being deleted', async () => {
    for (let round = 0; round < 5; round++) {
      const one = await hoodie('a');
      const id = await makeDrop(t.prisma, { releaseAt: minutes(DAY), hoodies: [one, await hoodie('b')] });
      const [drop, product] = await Promise.all([t.agent.delete(`${url}/${id}`), t.agent.delete(`/api/admin/products/${one}`)]);
      expect([drop.status, product.status]).toEqual([204, 204]);
    }
  });

  it('is closed without signing in', async () => {
    const id = randomUUID();
    await t.anonymous.get(url).expect(401);
    await t.anonymous.get(`${url}/${id}`).expect(401);
    await t.anonymous.post(url).send({}).expect(401);
    await t.anonymous.put(`${url}/${id}`).send({}).expect(401);
    await t.anonymous.delete(`${url}/${id}`).expect(401);
  });
});
