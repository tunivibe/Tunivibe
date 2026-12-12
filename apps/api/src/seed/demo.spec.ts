import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isLocalDatabase, readPhotoFolder } from './demo.js';

describe('isLocalDatabase', () => {
  it.each([
    ['postgresql://tunivibe:secret@localhost:5432/tunivibe?schema=public', true],
    ['postgresql://tunivibe:secret@127.0.0.1:5432/tunivibe', true],
    ['postgresql://tunivibe:secret@[::1]:5432/tunivibe', true],
    ['postgresql://tunivibe:secret@db.tuni-vibe.com:5432/tunivibe', false],
    ['postgresql://tunivibe:secret@localhost.evil.com:5432/tunivibe', false],
    ['not an address', false],
    [undefined, false],
  ])('%s → %s', (url, local) => {
    expect(isLocalDatabase(url)).toBe(local);
  });
});

describe('readPhotoFolder', () => {
  let folder: string;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'tunivibe-seed-photos-'));
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  it('reads the photos of a folder, in the order of their names', async () => {
    await writeFile(join(folder, 'b.JPG'), 'second');
    await writeFile(join(folder, 'a.webp'), 'first');
    await writeFile(join(folder, 'notes.txt'), 'not a photo');
    expect((await readPhotoFolder(folder)).map(String)).toEqual(['first', 'second']);
  });

  it('says plainly when the folder is missing or holds no photo', async () => {
    await expect(readPhotoFolder(join(folder, 'missing'))).rejects.toThrow(`Le dossier ${join(folder, 'missing')} n'existe pas.`);
    await expect(readPhotoFolder(folder)).rejects.toThrow(`Aucune photo JPEG, PNG ou WebP dans ${folder}.`);
  });
});
