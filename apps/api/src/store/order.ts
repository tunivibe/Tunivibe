import { firstSeen } from '../drops/release.js';
import type { WholeProduct } from '../products/products.service.js';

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
