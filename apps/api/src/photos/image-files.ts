import { copyFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type Metadata, type SharpOptions } from 'sharp';

/** The files made from each photo: three served sizes, and a large one kept for later needs. */
const FILES = [
  { name: '480', width: 480, quality: 80 },
  { name: '960', width: 960, quality: 80 },
  { name: '1600', width: 1600, quality: 80 },
  { name: 'master', width: 2400, quality: 90 },
] as const;

const ACCEPTED = new Set(['jpeg', 'png', 'webp']);
const MIN_WIDTH = 800;
const MAX_PIXELS = 50_000_000;

export type RefusalReason = 'format' | 'tooSmall' | 'tooLarge' | 'broken';

export class PhotoRefused extends Error {
  constructor(readonly reason: RefusalReason) {
    super(`Photo refused: ${reason}`);
  }
}

/** Small mistakes that every program tolerates are fine (some phones make them); missing parts are not. */
const TOLERANT = { failOn: 'error' } satisfies SharpOptions;

const fileName = (id: string, name: string) => `${id}-${name}.webp`;

/** Reads what the file really is, whatever its name says. */
async function inspect(input: Buffer): Promise<Metadata> {
  let metadata: Metadata;
  try {
    metadata = await sharp(input, { ...TOLERANT, limitInputPixels: false }).metadata();
  } catch {
    throw new PhotoRefused('format');
  }
  if (!ACCEPTED.has(metadata.format)) throw new PhotoRefused('format');
  if (metadata.width * metadata.height > MAX_PIXELS) throw new PhotoRefused('tooLarge');
  if (metadata.autoOrient.width < MIN_WIDTH) throw new PhotoRefused('tooSmall');
  return metadata;
}

/** The photo upright, in sRGB, as WebP, never enlarged. A failure here is the photo's fault. */
async function prepare(input: Buffer, width: number, quality: number): Promise<Buffer> {
  try {
    return await sharp(input, { ...TOLERANT, limitInputPixels: MAX_PIXELS })
      .autoOrient()
      .resize({ width, withoutEnlargement: true })
      .toColourspace('srgb')
      .webp({ quality })
      .toBuffer();
  } catch {
    throw new PhotoRefused('broken');
  }
}

/**
 * Writes a photo's files: upright, in sRGB, as WebP, never enlarged, and without
 * hidden data such as the place it was taken. Returns its size once upright.
 */
export async function writeImageFiles(dir: string, id: string, input: Buffer): Promise<{ width: number; height: number }> {
  const { autoOrient } = await inspect(input);
  // Written under another name first, so a half-written file is never served
  const temporary = (name: string) => join(dir, `${fileName(id, name)}.tmp`);
  try {
    for (const { name, width, quality } of FILES) await writeFile(temporary(name), await prepare(input, width, quality));
    for (const { name } of FILES) await rename(temporary(name), join(dir, fileName(id, name)));
  } catch (error) {
    await Promise.all(FILES.map(({ name }) => rm(temporary(name), { force: true })));
    await removeImageFiles(dir, [id]);
    // A refused photo, or a problem of ours such as a full disk: that one ends up in the logs
    throw error;
  }
  return { width: autoOrient.width, height: autoOrient.height };
}

/** Gives a photo's files to another photo id, as they are: for the demo catalogue's repeated photos. */
export async function copyImageFiles(dir: string, fromId: string, toId: string): Promise<void> {
  await Promise.all(FILES.map(({ name }) => copyFile(join(dir, fileName(fromId, name)), join(dir, fileName(toId, name)))));
}

/** Removes the files of photos; files that are already gone are fine. */
export async function removeImageFiles(dir: string, ids: string[]): Promise<void> {
  await Promise.all(ids.flatMap((id) => FILES.map(({ name }) => rm(join(dir, fileName(id, name)), { force: true }))));
}
