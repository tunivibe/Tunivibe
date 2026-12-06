import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import sharp from 'sharp';
import { ENV, type Env } from '../src/config/env.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { gif, jpeg } from './helpers/images.js';

const url = '/api/admin/photos';

describe('Photos (e2e)', () => {
  let t: TestApp;
  let dir: string;

  beforeEach(async () => {
    t = await createTestApp();
    dir = t.app.get<Env>(ENV).photosDir;
  });

  afterEach(async () => {
    vi.useRealTimers();
    await t.app.close();
  });

  const send = async (file: Buffer, name = 'photo.jpg') => t.agent.post(url).attach('photo', file, name);
  const pathOf = (address: string) => new URL(address).pathname;

  it('receives a photo and serves it in three sizes, kept for a year', async () => {
    const { status, body } = await send(await jpeg({ width: 2000, height: 2600 }));
    expect(status).toBe(201);
    expect(body).toMatchObject({ width: 2000, height: 2600 });
    expect(body.urls.small).toBe(`http://localhost:4000/api/photos/${body.id}-480.webp`);
    for (const [size, width] of [['small', 480], ['medium', 960], ['large', 1600]] as const) {
      const file = await t.anonymous.get(pathOf(body.urls[size])).buffer(true).expect(200);
      expect(file.headers['content-type']).toBe('image/webp');
      expect(file.headers['cache-control']).toBe('public, max-age=31536000, immutable');
      expect((await sharp(file.body as Buffer).metadata()).width).toBe(width);
    }
  });

  it('serves nothing else', async () => {
    const { body } = await send(await jpeg());
    for (const file of [`${body.id}-master.webp`, `${body.id}-720.webp`, `${randomUUID()}-480.webp`, '..%2F..%2F.env', '.env']) {
      await t.anonymous.get(`/api/photos/${file}`).expect(404);
    }
  });

  it('says why it refuses a photo', async () => {
    const cases: [Buffer, number, string][] = [
      [Buffer.from('pas une photo'), 415, 'format'],
      [await gif(), 415, 'format'],
      [await jpeg({ width: 500, height: 900 }), 400, 'tooSmall'],
      [Buffer.alloc(15 * 1024 * 1024 + 1), 413, 'tooLarge'],
    ];
    for (const [file, status, reason] of cases) {
      const res = await send(file);
      expect([res.status, res.body.reason]).toEqual([status, reason]);
    }
    expect((await t.agent.post(url)).body.reason).toBe('broken');
    expect(await t.prisma.photo.count()).toBe(0);
    expect(await readdir(dir)).toEqual([]);
  });

  it('receives several photos at once', async () => {
    const file = await jpeg();
    const answers = await Promise.all(Array.from({ length: 5 }, () => send(file)));
    expect(answers.map((answer) => answer.status)).toEqual([201, 201, 201, 201, 201]);
    expect(await readdir(dir)).toHaveLength(20);
  });

  it('forgets a photo that was never saved, after 24 hours', async () => {
    const file = await jpeg();
    const old = (await send(file)).body.id as string;
    const recent = (await send(file)).body.id as string;
    const saved = (await send(file)).body.id as string;
    const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
    const colour = await t.prisma.colour.create({ data: { nameFr: 'Noir', nameEn: 'Black', nameKey: 'noir', hex: '#0B0B0B' } });
    const product = await t.prisma.product.create({
      data: { id: randomUUID(), name: 'Test', colours: { create: { colourId: colour.id, position: 0 } } },
      include: { colours: true },
    });
    await t.prisma.photo.update({ where: { id: old }, data: { createdAt: hoursAgo(25) } });
    await t.prisma.photo.update({ where: { id: recent }, data: { createdAt: hoursAgo(23) } });
    await t.prisma.photo.update({ where: { id: saved }, data: { createdAt: hoursAgo(25), productColourId: product.colours[0]!.id } });

    const last = (await send(file)).body.id as string;
    const ids = (await t.prisma.photo.findMany()).map((photo) => photo.id);
    expect(ids.sort()).toEqual([recent, saved, last].sort());
    expect((await readdir(dir)).some((name) => name.startsWith(old))).toBe(false);
  });

  it('is closed without signing in', async () => {
    await t.anonymous.post(url).attach('photo', await jpeg(), 'photo.jpg').expect(401);
  });
});
