import { SHOP_LIMITS, SIZES, type PhotoDto, type StoreHoodie, type StoreHoodieDetail, type StoreShopHoodie } from '@tunivibe/schemas';
import { firstSeen } from '../drops/release.js';
import type { Photo } from '../generated/prisma/client.js';
import type { WholeProduct } from '../products/products.service.js';

/** A hoodie on sale that the store can show: it has an address and a price. */
export type Sellable = WholeProduct & { slug: string; priceMillimes: number };

/** The pieces held in bags per size (variant id), read once per request (features/bag.md). */
export type Held = ReadonlyMap<string, number>;
const NONE: Held = new Map();

/** A size has a piece left for the store's pages when its stock is above the pieces held in all bags. */
export const pieceLeft = (variant: { id: string; stock: number }, held: Held): boolean => variant.stock - (held.get(variant.id) ?? 0) > 0;

export const isSellable = (product: WholeProduct): product is Sellable => product.slug !== null && product.priceMillimes !== null;

/** The first colour's first photo: the hoodie's main photo. */
export const mainPhoto = (product: WholeProduct): Photo | null => product.colours[0]?.photos[0] ?? null;

/** A hoodie on sale, as a card of the store shows it (features/home.md, "The drop"). */
export function toStoreHoodie(product: Sellable, toDto: (photo: Photo) => PhotoDto, held: Held = NONE): StoreHoodie {
  const [main, second] = product.colours[0]?.photos ?? [];
  return {
    slug: product.slug,
    name: product.name,
    priceMillimes: product.priceMillimes,
    line: product.line,
    colours: product.colours.map(({ colour }) => ({ nameFr: colour.nameFr, nameEn: colour.nameEn, hex: colour.hex })),
    photo: main ? toDto(main) : null,
    second: second ? toDto(second) : null,
    soldOut: product.colours.every((entry) => entry.variants.every((variant) => !pieceLeft(variant, held))),
  };
}

/**
 * A hoodie behind one of the shop's doors (features/shop.md, "API"): each colour with its
 * photos and its own stock per size, since the shop follows the chosen colour.
 */
export function toShopHoodie(
  product: Sellable,
  now: Date,
  shownDropId: string | null,
  toDto: (photo: Photo) => PhotoDto,
  withPosition: boolean,
  held: Held = NONE,
): StoreShopHoodie {
  const seen = firstSeen(product, now);
  const inShown = shownDropId !== null && product.dropId === shownDropId;
  const sizes = SIZES.filter((size) => product.sizes.includes(size));
  return {
    slug: product.slug,
    name: product.name,
    priceMillimes: product.priceMillimes,
    line: product.line,
    audience: product.audience,
    seenAt: seen?.toISOString() ?? null,
    dropPosition: withPosition && inShown ? product.dropPosition : null,
    isNew: inShown || (product.dropId === null && seen !== null && now.getTime() - seen.getTime() < SHOP_LIMITS.newDays * 86_400_000),
    colours: product.colours.map(({ colour, photos, variants }) => ({
      key: colour.nameKey,
      nameFr: colour.nameFr,
      nameEn: colour.nameEn,
      hex: colour.hex,
      photo: photos[0] ? toDto(photos[0]) : null,
      second: photos[1] ? toDto(photos[1]) : null,
      sizes: sizes.map((size) => ({ size, inStock: variants.some((variant) => variant.size === size && pieceLeft(variant, held)) })),
    })),
  };
}

/**
 * A hoodie on sale as its page shows it (features/hoodie-page.md, "API"): its texts, and each
 * colour with every photo and whether it has a piece left in each size. Never stock numbers.
 */
export function toHoodieDetail(product: Sellable, toDto: (photo: Photo) => PhotoDto, held: Held = NONE): StoreHoodieDetail {
  const sizes = SIZES.filter((size) => product.sizes.includes(size));
  return {
    slug: product.slug,
    name: product.name,
    priceMillimes: product.priceMillimes,
    line: product.line,
    lineSource: product.lineSource,
    audience: product.audience,
    summary: product.summary,
    description: product.description,
    fit: product.fit,
    care: product.care,
    colours: product.colours.map(({ colour, photos, variants }) => ({
      key: colour.nameKey,
      nameFr: colour.nameFr,
      nameEn: colour.nameEn,
      hex: colour.hex,
      photos: photos.map(toDto),
      sizes: sizes.map((size) => ({ size, inStock: variants.some((variant) => variant.size === size && pieceLeft(variant, held)) })),
    })),
  };
}
