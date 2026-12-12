import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import sharp from 'sharp';
import { searchable, slugify } from '../common/text.js';
import type { Audience, Size } from '../generated/prisma/enums.js';
import { copyImageFiles, PhotoRefused, removeImageFiles, writeImageFiles } from '../photos/image-files.js';
import type { PrismaService } from '../prisma/prisma.service.js';

/**
 * A demo catalogue for a local database (`pnpm db:seed`): enough hoodies, colours and drops
 * to try the home page, the shop and the dashboard. Never for a server's database.
 */

export interface SeedOptions {
  /** Where the API keeps its photos (PHOTOS_DIR) */
  photosDir: string;
  now?: Date;
  /** When Drop 002 comes out, in minutes from now: 3 days by default */
  releaseInMinutes?: number;
  /** Your own photos, used in turn instead of the drawn ones */
  photos?: Buffer[];
}

export interface SeedSummary {
  hoodies: number;
  drops: number;
  colours: number;
  photos: number;
  /** When Drop 002 comes out */
  nextRelease: Date;
}

/** The photos of a folder, in the order of their names (`--photos <folder>`). */
export async function readPhotoFolder(folder: string): Promise<Buffer[]> {
  let names: string[];
  try {
    names = await readdir(folder);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || (error as NodeJS.ErrnoException).code === 'ENOTDIR') {
      throw new Error(`Le dossier ${folder} n'existe pas.`);
    }
    throw error;
  }
  const photos = names.filter((name) => ['.jpg', '.jpeg', '.png', '.webp'].includes(extname(name).toLowerCase())).sort();
  if (photos.length === 0) throw new Error(`Aucune photo JPEG, PNG ou WebP dans ${folder}.`);
  return Promise.all(photos.map((name) => readFile(join(folder, name))));
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Whether a database address is on this computer: the seed refuses any other. */
export function isLocalDatabase(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

const COLOURS = [
  { nameFr: 'Noir', nameEn: 'Black', hex: '#1C1C1E' },
  { nameFr: 'Blanc', nameEn: 'White', hex: '#F4F1EA' },
  { nameFr: 'Camel', nameEn: 'Camel', hex: '#A8714F' },
  { nameFr: 'Vert', nameEn: 'Green', hex: '#2F4A42' },
  { nameFr: 'Rose', nameEn: 'Pink', hex: '#DDB3AE' },
  { nameFr: 'Gris', nameEn: 'Grey', hex: '#8C8C8C' },
  { nameFr: 'Bordeaux', nameEn: 'Burgundy', hex: '#722F37' },
] as const;
type ColourName = (typeof COLOURS)[number]['nameFr'];

const FOUR: Size[] = ['s', 'm', 'l', 'xl'];
const SIX: Size[] = ['xs', 's', 'm', 'l', 'xl', 'xxl'];

type DropKey = 'old' | 'shown' | 'next' | 'undated';

interface DemoHoodie {
  name: string;
  /** In dinars */
  price: number | null;
  audience: Audience;
  /** Each colour with its stock: one number for every size, or per size (6 for the others) */
  colours: [ColourName, number | Partial<Record<Size, number>>][];
  sizes?: Size[];
  line?: string;
  drop?: DropKey;
  /** Never online: no address yet */
  draft?: boolean;
  /** Without a drop: when customers first saw it */
  seenDaysAgo?: number;
}

const LONG_NAME = 'Hoodie au nom très long pour voir comment la carte se comporte avec 80 caractères';
const LONG_LINE = 'Une phrase de démonstration de quatre-vingts caractères, longue comme un couplet';

/** In each drop, in the drop's order. */
const DROP_HOODIES: DemoHoodie[] = [
  // Drop 001: out yesterday, the drop the store shows
  { name: 'Hoodie Sable', price: 89.5, audience: 'unisex', colours: [['Camel', 6], ['Noir', 6]], line: 'Une phrase de démonstration', drop: 'shown' },
  // Its black M is sold out, its white M isn't: the shop follows the chosen colour
  { name: 'Hoodie Nuit', price: 99, audience: 'men', colours: [['Noir', { m: 0 }], ['Blanc', { s: 0, m: 3 }]], drop: 'shown' },
  { name: 'Hoodie Forêt', price: 95, audience: 'unisex', colours: [['Vert', 6]], line: 'Une autre phrase, un peu plus longue que la première', drop: 'shown' },
  { name: 'Hoodie Rose', price: 89, audience: 'women', colours: [['Rose', 6], ['Noir', { l: 1, xl: 0 }]], drop: 'shown' },
  { name: 'Hoodie Neige', price: 89, audience: 'men', colours: [['Blanc', 0]], drop: 'shown' },
  { name: LONG_NAME, price: 109, audience: 'men', colours: [['Gris', 6]], sizes: SIX, line: LONG_LINE, drop: 'shown' },
  { name: 'Hoodie Grenat', price: 95, audience: 'women', colours: [['Bordeaux', 6]], drop: 'shown' },
  // Drop 000: an earlier drop, what is left stays on sale
  { name: 'Hoodie Archive', price: 79, audience: 'men', colours: [['Noir', { s: 0, m: 0 }]], drop: 'old' },
  { name: 'Hoodie Épuisé', price: 79, audience: 'unisex', colours: [['Gris', 0]], drop: 'old' },
  { name: 'Hoodie Mémoire', price: 79, audience: 'women', colours: [['Camel', 2]], drop: 'old' },
  // Drop 002: announced, hidden from customers until it comes out
  { name: 'Hoodie Secret', price: 99, audience: 'unisex', colours: [['Noir', 6]], line: "Une phrase cachée jusqu'à la sortie", drop: 'next' },
  { name: 'Hoodie Bientôt', price: 99, audience: 'women', colours: [['Rose', 6]], drop: 'next' },
  { name: 'Hoodie Surprise', price: 105, audience: 'men', colours: [['Vert', 6], ['Noir', 6]], drop: 'next' },
  // Drop 003: being prepared, without a date
  { name: 'Hoodie du drop en préparation', price: 99, audience: 'unisex', colours: [['Bordeaux', 6]], drop: 'undated', draft: true },
];

const PLACES = [
  'Bab Souika', 'Lafayette', 'Menzah', 'La Marsa', 'Médina', 'Sidi Bou Saïd', 'Carthage', 'Bardo',
  'Ennasr', 'Ariana', 'Le Kram', 'La Goulette', 'El Manar', 'Mutuelleville', 'Belvédère', 'Montplaisir',
  'Ezzahra', 'Hammamet', 'Sousse', 'Bizerte', 'Kairouan', 'Djerba', 'Tozeur', 'Tabarka',
];
const AUDIENCES: Audience[] = ['unisex', 'men', 'men', 'women'];
const NAMES = COLOURS.map(({ nameFr }) => nameFr);

/** Hoodies without a drop, seen one after the other: the first ones are still new. */
const OTHER_HOODIES: DemoHoodie[] = [
  ...PLACES.map((place, index): DemoHoodie => {
    const colour = NAMES[index % NAMES.length]!;
    const colours: DemoHoodie['colours'] = index % 7 === 3 ? [[colour, 0]] : [[colour, index % 5 === 1 ? { m: 1, l: 0 } : 6]];
    if (index % 3 === 0) colours.push([NAMES[(index + 2) % NAMES.length]!, { l: 0 }]);
    return {
      name: `Hoodie ${place}`,
      price: 59 + ((index * 7) % 9) * 10 + (index % 2) * 0.5,
      audience: AUDIENCES[index % AUDIENCES.length]!,
      colours,
      sizes: index % 5 === 0 ? SIX : FOUR,
      seenDaysAgo: 2 + index * 2,
    };
  }),
  { name: 'Hoodie en préparation', price: null, audience: 'unisex', colours: [['Gris', 6]], draft: true },
];

const DAY = 86_400_000;
const wholeMinute = (date: Date) => new Date(Math.floor(date.getTime() / 60_000) * 60_000);

/** A drawn photo of a hoodie in its colour: its front, or its back. */
function drawnPhoto(hex: string, view: 'front' | 'back'): Promise<Buffer> {
  const front = view === 'front';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
  <rect width="900" height="1200" fill="#DCD3C3"/>
  <g fill="${hex}" stroke="#342B29" stroke-opacity="0.25" stroke-width="4">
    <path d="M270 400 L170 880 L250 900 L300 560 Z"/>
    <path d="M630 400 L730 880 L650 900 L600 560 Z"/>
    <path d="M300 360 Q450 300 600 360 L640 420 L620 1000 Q450 1030 280 1000 L260 420 Z"/>
    <ellipse cx="450" cy="300" rx="140" ry="130"/>
  </g>
  ${front ? '<ellipse cx="450" cy="315" rx="72" ry="85" fill="#342B29" fill-opacity="0.35"/><rect x="345" y="760" width="210" height="120" rx="12" fill="none" stroke="#342B29" stroke-opacity="0.3" stroke-width="4"/>' : ''}
  <text x="450" y="1120" text-anchor="middle" font-family="sans-serif" font-size="30" fill="#5F514C">Photo de démo · ${front ? 'devant' : 'dos'}</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** The number of hoodies and drops: the seed only fills an empty catalogue. */
export async function catalogueSize(prisma: PrismaService): Promise<{ hoodies: number; drops: number }> {
  const [hoodies, drops] = await Promise.all([prisma.product.count(), prisma.drop.count()]);
  return { hoodies, drops };
}

/** Deletes every hoodie, drop and photo, files included. Keeps the colours and the team. */
export async function clearCatalogue(prisma: PrismaService, photosDir: string): Promise<void> {
  const photos = await prisma.photo.findMany({ select: { id: true } });
  await prisma.$transaction([prisma.product.deleteMany(), prisma.drop.deleteMany(), prisma.photo.deleteMany()]);
  await removeImageFiles(
    photosDir,
    photos.map(({ id }) => id),
  );
}

/** Fills an empty catalogue with the demo hoodies, drops and their photos. */
export async function seedDemo(prisma: PrismaService, { photosDir, now = new Date(), releaseInMinutes = 3 * 24 * 60, photos = [] }: SeedOptions): Promise<SeedSummary> {
  await mkdir(photosDir, { recursive: true });

  const colourIds = new Map<ColourName, string>();
  for (const colour of COLOURS) {
    const nameKey = searchable(colour.nameFr);
    const { id } = await prisma.colour.upsert({ where: { nameKey }, create: { ...colour, nameKey }, update: {} });
    colourIds.set(colour.nameFr, id);
  }

  const minute = wholeMinute(now);
  const moments: Record<DropKey, Date | null> = {
    old: new Date(minute.getTime() - 30 * DAY),
    shown: new Date(minute.getTime() - DAY),
    next: new Date(minute.getTime() + releaseInMinutes * 60_000),
    undated: null,
  };
  const drops: { key: DropKey; name: string; introFr: string; introEn: string }[] = [
    { key: 'old', name: 'Drop 000', introFr: 'Un drop plus ancien, pour la démonstration.', introEn: 'An earlier drop, for the demo.' },
    { key: 'shown', name: 'Drop 001', introFr: 'Le drop de démonstration, sorti hier.', introEn: 'The demo drop, out yesterday.' },
    { key: 'next', name: 'Drop 002', introFr: 'Le prochain drop de démonstration.', introEn: '' },
    { key: 'undated', name: 'Drop 003', introFr: '', introEn: '' },
  ];
  const dropIds = new Map<DropKey, string>();
  for (const drop of drops) {
    const id = randomUUID();
    const releaseAt = moments[drop.key];
    const out = drop.key === 'old' || drop.key === 'shown';
    await prisma.drop.create({
      data: {
        id,
        name: drop.name,
        nameKey: searchable(drop.name),
        introFr: drop.introFr,
        introEn: drop.introEn,
        releaseAt,
        releasedAt: out ? releaseAt : null,
        announced: drop.key === 'next',
      },
    });
    dropIds.set(drop.key, id);
  }

  // Each picture is prepared once (a drawn one per colour and view, or one of your own, used in turn); the
  // other photos showing it get a copy of its files
  const prepared = new Map<string, Promise<{ id: string; width: number; height: number } | null>>();
  const prepare = (key: string, input: () => Promise<Buffer>) => {
    if (!prepared.has(key)) {
      const id = randomUUID();
      prepared.set(
        key,
        input()
          .then((buffer) => writeImageFiles(photosDir, id, buffer))
          .then((size) => ({ id, ...size }))
          .catch((error: unknown) => {
            // One of your photos the API would refuse (too small, not a photo): a drawn one replaces it
            if (error instanceof PhotoRefused) return null;
            throw error;
          }),
      );
    }
    return prepared.get(key)!;
  };
  let photoCount = 0;
  const used = new Set<string>();
  const writePhoto = async (hex: string, view: 'front' | 'back') => {
    const turn = photoCount;
    photoCount += 1;
    const own = photos.length ? await prepare(`own-${turn % photos.length}`, async () => photos[turn % photos.length]!) : null;
    const source = own ?? (await prepare(`${hex}-${view}`, () => drawnPhoto(hex, view)))!;
    // The first photo showing a picture is the picture itself: no file is left without its photo
    if (!used.has(source.id)) {
      used.add(source.id);
      return source;
    }
    const id = randomUUID();
    await copyImageFiles(photosDir, source.id, id);
    return { id, width: source.width, height: source.height };
  };

  const positions = new Map<DropKey, number>();
  for (const hoodie of [...DROP_HOODIES, ...OTHER_HOODIES]) {
    const sizes = hoodie.sizes ?? FOUR;
    const position = hoodie.drop ? (positions.get(hoodie.drop) ?? 0) : null;
    if (hoodie.drop) positions.set(hoodie.drop, (position ?? 0) + 1);
    const release = hoodie.drop ? moments[hoodie.drop] : null;
    // When customers first saw it: its drop's release once out, otherwise its own first day online
    const firstLiveAt = hoodie.draft || hoodie.drop === 'next' ? null : (hoodie.drop ? release : new Date(minute.getTime() - (hoodie.seenDaysAgo ?? 1) * DAY));

    const colours = [];
    for (const [position, [name, stock]] of hoodie.colours.entries()) {
      const { hex } = COLOURS.find((colour) => colour.nameFr === name)!;
      const pictures = [await writePhoto(hex, 'front'), await writePhoto(hex, 'back')];
      colours.push({
        colourId: colourIds.get(name)!,
        position,
        variants: { create: sizes.map((size) => ({ size, stock: typeof stock === 'number' ? stock : (stock[size] ?? 6) })) },
        photos: { create: pictures.map((picture, place) => ({ ...picture, position: place })) },
      });
    }

    await prisma.product.create({
      data: {
        id: randomUUID(),
        name: hoodie.name,
        slug: hoodie.draft ? null : slugify(hoodie.name),
        priceMillimes: hoodie.price === null ? null : Math.round(hoodie.price * 1000),
        audience: hoodie.audience,
        status: hoodie.draft ? 'draft' : 'live',
        line: hoodie.line ?? null,
        lineSource: hoodie.line ? 'Démo' : '',
        summary: 'Un hoodie de démonstration.',
        sizes,
        searchText: searchable(`${hoodie.name} ${hoodie.line ?? ''}`),
        firstLiveAt,
        dropId: hoodie.drop ? dropIds.get(hoodie.drop)! : null,
        dropPosition: position,
        colours: { create: colours },
      },
    });
  }

  return {
    hoodies: DROP_HOODIES.length + OTHER_HOODIES.length,
    drops: drops.length,
    colours: COLOURS.length,
    photos: photoCount,
    nextRelease: moments.next!,
  };
}
