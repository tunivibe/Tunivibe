import { rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type Metadata } from 'sharp';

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

const fileName = (id: string, name: string) => `${id}-${name}.webp`;

/** Reads what the file really is, whatever its name says. */
async function inspect(input: Buffer): Promise<Metadata> {
  let metadata: Metadata;
  try {
    metadata = await sharp(input, { limitInputPixels: false }).metadata();
  } catch {
    throw new PhotoRefused('format');
  }
  if (!ACCEPTED.has(metadata.format)) throw new PhotoRefused('format');
  if (metadata.width * metadata.height > MAX_PIXELS) throw new PhotoRefused('tooLarge');
  if (metadata.autoOrient.width < MIN_WIDTH) throw new PhotoRefused('tooSmall');
  return metadata;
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
    for (const { name, width, quality } of FILES) {
      await sharp(input, { limitInputPixels: MAX_PIXELS })
        .autoOrient()
        .resize({ width, withoutEnlargement: true })
        .toColourspace('srgb')
        .webp({ quality })
        .toFile(temporary(name));
    }
    for (const { name } of FILES) await rename(temporary(name), join(dir, fileName(id, name)));
  } catch (error) {
    await Promise.all(FILES.map(({ name }) => rm(temporary(name), { force: true })));
    await removeImageFiles(dir, [id]);
    // A full disk is our problem, not the photo's
    if (error instanceof Error && 'code' in error) throw error;
    throw new PhotoRefused('broken');
  }
  return { width: autoOrient.width, height: autoOrient.height };
}

/** Removes the files of photos; files that are already gone are fine. */
export async function removeImageFiles(dir: string, ids: string[]): Promise<void> {
  await Promise.all(ids.flatMap((id) => FILES.map(({ name }) => rm(join(dir, fileName(id, name)), { force: true }))));
}
