import { HOODIE_PAGE_LIMITS } from '@tunivibe/schemas';
import { firstSeen } from '../drops/release.js';
import type { WholeProduct } from '../products/products.service.js';
import { pieceLeft, type Held } from './cards.js';

/**
 * The home page's order (features/home.md, "The lines"): the shown drop's hoodies in the
 * drop's order, then the others, the most recently seen by customers first.
 */
export function homeOrder<T extends WholeProduct>(hoodies: T[], shownDropId: string | null, now: Date): T[] {
  const seen = (product: T) => firstSeen(product, now)?.getTime() ?? 0;
  const inShown = (product: T) => shownDropId !== null && product.dropId === shownDropId;
  return [...hoodies].sort((a, b) => {
    if (inShown(a) !== inShown(b)) return inShown(a) ? -1 : 1;
    if (inShown(a)) return (a.dropPosition ?? 0) - (b.dropPosition ?? 0);
    return seen(b) - seen(a) || a.id.localeCompare(b.id);
  });
}

/**
 * Homme takes the first hoodie for men, otherwise the first for everyone; Femme the
 * same for women, never the hoodie Homme took (features/home.md, "Homme / Femme").
 */
export function chooseSides<T extends WholeProduct>(ordered: T[]): { men: T | null; women: T | null } {
  const first = (audience: WholeProduct['audience'], not?: T | null) => ordered.find((product) => product.audience === audience && product !== not) ?? null;
  const men = first('men') ?? first('unisex');
  const women = first('women') ?? first('unisex', men);
  return { men, women };
}

/** A piece left in a size the hoodie still comes in, in any colour. */
export const hasPieceLeft = (product: WholeProduct, held: Held = new Map()): boolean =>
  product.colours.some((colour) => colour.variants.some((variant) => pieceLeft(variant, held) && product.sizes.includes(variant.size)));

/**
 * "Tu aimeras aussi" (features/hoodie-page.md): hoodies its own shop page would show, never
 * itself; its drop first in the drop's order (when it is the shown drop), then the most
 * recently seen; those with a piece left before sold-out ones; at most 4, never filled up.
 */
export function alsoLike<T extends WholeProduct>(onSale: T[], hoodie: T, shownDropId: string | null, now: Date, held: Held = new Map()): T[] {
  const shown = (product: T) => hoodie.audience === 'unisex' || product.audience === 'unisex' || product.audience === hoodie.audience;
  const inItsDrop = (product: T) => shownDropId !== null && hoodie.dropId === shownDropId && product.dropId === shownDropId;
  const seen = (product: T) => firstSeen(product, now)?.getTime() ?? 0;
  return onSale
    .filter((product) => product.id !== hoodie.id && shown(product))
    .sort((a, b) => {
      if (hasPieceLeft(a, held) !== hasPieceLeft(b, held)) return hasPieceLeft(a, held) ? -1 : 1;
      if (inItsDrop(a) !== inItsDrop(b)) return inItsDrop(a) ? -1 : 1;
      if (inItsDrop(a)) return (a.dropPosition ?? 0) - (b.dropPosition ?? 0);
      return seen(b) - seen(a) || a.id.localeCompare(b.id);
    })
    .slice(0, HOODIE_PAGE_LIMITS.alsoLike);
}
