import { randomUUID } from 'node:crypto';
import { createTestApp, type TestApp } from './helpers/app.js';

const url = '/api/admin/colours';
const noir = { nameFr: 'Noir', nameEn: 'Black', hex: '#0B0B0B' };

describe('Colours (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  /** A draft hoodie in one colour, with one size. */
  async function hoodieIn(colourId: string) {
    const product = await t.prisma.product.create({
      data: {
        id: randomUUID(),
        name: 'Test',
        sizes: ['m'],
        colours: { create: { colourId, position: 0, variants: { create: { size: 'm', stock: 0 } } } },
      },
      include: { colours: { include: { variants: true } } },
    });
    return product.colours[0]!.variants[0]!;
  }

  it('adds, lists, corrects and removes a colour', async () => {
    const added = await t.agent.post(url).send({ ...noir, nameFr: ' Noir ', hex: '#0b0b0b' }).expect(201);
    expect(added.body).toEqual({ id: expect.any(String), ...noir, usedBy: 0 });
    await t.agent.post(url).send({ nameFr: 'Blanc', nameEn: 'White', hex: '#FFFFFF' }).expect(201);
    await t.agent.post(url).send({ nameFr: 'Écru', nameEn: 'Ecru', hex: '#EDE6DA' }).expect(201);

    const list = await t.agent.get(url).expect(200);
    expect(list.body.map((colour: { nameFr: string }) => colour.nameFr)).toEqual(['Blanc', 'Écru', 'Noir']);

    const corrected = await t.agent.put(`${url}/${added.body.id}`).send({ ...noir, nameFr: 'Noir profond' }).expect(200);
    expect(corrected.body.nameFr).toBe('Noir profond');

    await t.agent.delete(`${url}/${added.body.id}`).expect(204);
    expect((await t.agent.get(url)).body).toHaveLength(2);
    await t.agent.delete(`${url}/${added.body.id}`).expect(404);
  });

  it('refuses a name already in the list, whatever its capitals or accents', async () => {
    const first = await t.agent.post(url).send({ ...noir, nameFr: 'Écru' }).expect(201);
    const again = await t.agent.post(url).send({ ...noir, nameFr: ' ECRU ' }).expect(409);
    expect(again.body).toMatchObject({ reason: 'taken' });

    const other = await t.agent.post(url).send(noir).expect(201);
    const renamed = await t.agent.put(`${url}/${other.body.id}`).send({ ...noir, nameFr: 'ecru' }).expect(409);
    expect(renamed.body).toMatchObject({ reason: 'taken' });
    // Correcting a colour without changing its name is fine
    await t.agent.put(`${url}/${first.body.id}`).send({ nameFr: 'Écru', nameEn: 'Ecru', hex: '#EEEEEE' }).expect(200);
  });

  it('counts the hoodies of a colour and refuses to remove one that is used', async () => {
    const { body: colour } = await t.agent.post(url).send(noir).expect(201);
    await hoodieIn(colour.id);
    expect((await t.agent.get(url)).body[0].usedBy).toBe(1);
    const refused = await t.agent.delete(`${url}/${colour.id}`).expect(409);
    expect(refused.body).toMatchObject({ reason: 'used', usedBy: 1 });
  });

  it('explains invalid input', async () => {
    const res = await t.agent.post(url).send({ ...noir, nameFr: '', hex: 'noir' }).expect(400);
    expect(res.body.issues.map((issue: { path: string }) => issue.path).sort()).toEqual(['hex', 'nameFr']);
    await t.agent.put(`${url}/pas-un-id`).send(noir).expect(400);
    await t.agent.put(`${url}/${randomUUID()}`).send(noir).expect(404);
  });

  it('is closed without signing in', async () => {
    const id = randomUUID();
    await t.anonymous.get(url).expect(401);
    await t.anonymous.post(url).send(noir).expect(401);
    await t.anonymous.put(`${url}/${id}`).send(noir).expect(401);
    await t.anonymous.delete(`${url}/${id}`).expect(401);
  });

  it('never lets the stock go below 0', async () => {
    const { body: colour } = await t.agent.post(url).send(noir).expect(201);
    const variant = await hoodieIn(colour.id);
    await expect(t.prisma.variant.update({ where: { id: variant.id }, data: { stock: { decrement: 1 } } })).rejects.toThrow(/Variant_stock_check/);
  });
});
