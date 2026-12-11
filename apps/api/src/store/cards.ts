import type { PhotoDto, StoreHoodie } from '@tunivibe/schemas';
import type { Photo } from '../generated/prisma/client.js';
import type { WholeProduct } from '../products/products.service.js';

/** A hoodie on sale that the store can show: it has an address and a price. */
export type Sellable = WholeProduct & { slug: string; priceMillimes: number };

export const isSellable = (product: WholeProduct): product is Sellable => product.slug !== null && product.priceMillimes !== null;

/** The first colour's first photo: the hoodie's main photo. */
export const mainPhoto = (product: WholeProduct): Photo | null => product.colours[0]?.photos[0] ?? null;

/** A hoodie on sale, as a card of the store shows it (features/home.md, "The drop"). */
export function toStoreHoodie(product: Sellable, toDto: (photo: Photo) => PhotoDto): StoreHoodie {
  const [main, second] = product.colours[0]?.photos ?? [];
  return {
    slug: product.slug,
    name: product.name,
    priceMillimes: product.priceMillimes,
    line: product.line,
    colours: product.colours.map(({ colour }) => ({ nameFr: colour.nameFr, nameEn: colour.nameEn, hex: colour.hex })),
    photo: main ? toDto(main) : null,
    second: second ? toDto(second) : null,
    soldOut: product.colours.every((entry) => entry.variants.every((variant) => variant.stock === 0)),
  };
}
