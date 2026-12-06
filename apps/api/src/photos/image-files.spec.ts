import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { brokenJpeg, gif, jpeg, png, quirkyJpeg, webp } from '../../test/helpers/images.js';
import { PhotoRefused, removeImageFiles, writeImageFiles } from './image-files.js';

const id = '00000000-0000-4000-8000-000000000001';

describe('photo files', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'tunivibe-photos-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const read = (name: string) => sharp(join(dir, `${id}-${name}.webp`)).metadata();

  it('turns a sideways phone photo upright and drops its hidden data', async () => {
    const input = await jpeg({ width: 3200, height: 2400, orientation: 6, withGps: true });
    expect((await sharp(input).metadata()).exif).toBeDefined();
    expect(await writeImageFiles(dir, id, input)).toEqual({ width: 2400, height: 3200 });
    const meta = await read('960');
    expect([meta.format, meta.width, meta.height]).toEqual(['webp', 960, 1280]);
    for (const name of ['480', '960', '1600', 'master']) {
      const { exif, xmp, orientation } = await read(name);
      expect([exif, xmp, orientation]).toEqual([undefined, undefined, undefined]);
    }
  });

  it('writes the four sizes and never enlarges a photo', async () => {
    await writeImageFiles(dir, id, await png({ width: 1000, height: 1200 }));
    expect((await readdir(dir)).sort()).toEqual([`${id}-1600.webp`, `${id}-480.webp`, `${id}-960.webp`, `${id}-master.webp`]);
    expect((await read('480')).width).toBe(480);
    expect((await read('960')).width).toBe(960);
    expect((await read('1600')).width).toBe(1000);
    expect((await read('master')).width).toBe(1000);
  });

  it('accepts WebP, and a JPEG made for printing (CMYK)', async () => {
    await writeImageFiles(dir, id, await webp());
    await writeImageFiles(dir, id, await jpeg({ cmyk: true }));
    expect((await read('960')).space).toBe('srgb');
  });

  it.each([
    ['a text file', () => Promise.resolve(Buffer.from('pas une photo')), 'format'],
    ['an empty file', () => Promise.resolve(Buffer.alloc(0)), 'format'],
    ['a GIF', () => gif(), 'format'],
    ['an SVG', () => Promise.resolve(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"/>')), 'format'],
    ['a JPEG cut in the middle', () => brokenJpeg(), 'broken'],
    ['a photo under 800px wide', () => jpeg({ width: 799, height: 1600 }), 'tooSmall'],
    ['a photo above 50 megapixels', () => jpeg({ width: 8000, height: 6300 }), 'tooLarge'],
  ])('refuses %s and leaves no file behind', async (_what, make, reason) => {
    await expect(writeImageFiles(dir, id, await make())).rejects.toMatchObject({ reason });
    expect(await readdir(dir)).toEqual([]);
  });

  it('accepts a photo with a harmless mistake, as some phones make', async () => {
    expect(await writeImageFiles(dir, id, await quirkyJpeg())).toEqual({ width: 1200, height: 1600 });
  });

  it('never blames the photo when the folder is the problem', async () => {
    const error = await writeImageFiles(join(dir, 'absent'), id, await jpeg()).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(PhotoRefused);
    expect(error).toMatchObject({ code: 'ENOENT' });
  });

  it('measures the width of a sideways photo once upright', async () => {
    await expect(writeImageFiles(dir, id, await jpeg({ width: 1600, height: 700, orientation: 6 }))).rejects.toMatchObject({ reason: 'tooSmall' });
  });

  it('removes the files of a photo, even when some are already gone', async () => {
    await writeImageFiles(dir, id, await jpeg());
    await rm(join(dir, `${id}-480.webp`));
    await removeImageFiles(dir, [id, '00000000-0000-4000-8000-000000000002']);
    expect(await readdir(dir)).toEqual([]);
  });
});
