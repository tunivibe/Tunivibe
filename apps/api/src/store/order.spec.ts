import type { WholeProduct } from '../products/products.service.js';
import { alsoLike, chooseSides, homeOrder } from './order.js';

const NOW = new Date('2026-12-18T17:00:00.000Z');
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

/** Only what the order reads. */
const hoodie = (id: string, fields: Partial<WholeProduct> = {}) =>
  ({ id, status: 'live', audience: 'unisex', dropId: null, dropPosition: null, firstLiveAt: null, drop: null, ...fields }) as WholeProduct;

describe("the home page's order", () => {
  it('puts the shown drop first, in its order, then the latest seen', () => {
    const ordered = homeOrder(
      [
        hoodie('old', { firstLiveAt: ago(300) }),
        hoodie('drop-second', { dropId: 'shown', dropPosition: 1, firstLiveAt: ago(10) }),
        hoodie('recent', { firstLiveAt: ago(20) }),
        hoodie('drop-first', { dropId: 'shown', dropPosition: 0, firstLiveAt: ago(10) }),
        hoodie('other-drop', { dropId: 'ended', dropPosition: 0, firstLiveAt: ago(100) }),
      ],
      'shown',
      NOW,
    );
    expect(ordered.map((one) => one.id)).toEqual(['drop-first', 'drop-second', 'recent', 'other-drop', 'old']);
  });

  it('keeps the same order without a shown drop', () => {
    const ordered = homeOrder([hoodie('b', { firstLiveAt: ago(5) }), hoodie('a', { firstLiveAt: ago(5) }), hoodie('c', { firstLiveAt: ago(1) })], null, NOW);
    expect(ordered.map((one) => one.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('the two sides', () => {
  const ids = (sides: ReturnType<typeof chooseSides>) => [sides.men?.id ?? null, sides.women?.id ?? null];

  it('takes a Mixte hoodie once: Homme first, Femme the next one', () => {
    expect(ids(chooseSides([hoodie('A'), hoodie('B')]))).toEqual(['A', 'B']);
  });

  it("prefers each side's own hoodies", () => {
    expect(ids(chooseSides([hoodie('C', { audience: 'women' }), hoodie('A')]))).toEqual(['A', 'C']);
    expect(ids(chooseSides([hoodie('A'), hoodie('D', { audience: 'men' }), hoodie('C', { audience: 'women' })]))).toEqual(['D', 'C']);
  });

  it('leaves a side empty without a hoodie for it', () => {
    expect(ids(chooseSides([hoodie('D', { audience: 'men' })]))).toEqual(['D', null]);
    expect(ids(chooseSides([hoodie('A')]))).toEqual(['A', null]);
    expect(ids(chooseSides([]))).toEqual([null, null]);
  });
});

describe('"Tu aimeras aussi"', () => {
  /** A hoodie with a piece left in M, or none. */
  const one = (id: string, fields: Partial<WholeProduct> & { left?: boolean } = {}) => {
    const { left = true, ...rest } = fields;
    return hoodie(id, { sizes: ['m'], colours: [{ variants: [{ size: 'm', stock: left ? 2 : 0 }] }] as WholeProduct['colours'], firstLiveAt: ago(60), ...rest });
  };
  const ids = (list: WholeProduct[]) => list.map((item) => item.id);

  it("shows only what the hoodie's own shop page shows", () => {
    const men = one('men', { audience: 'men', dropId: 'shown', dropPosition: 0 });
    const onSale = [men, one('drop-women', { audience: 'women', dropId: 'shown', dropPosition: 1 }), one('drop-unisex', { audience: 'unisex', dropId: 'shown', dropPosition: 2 }), one('other-men', { audience: 'men' })];
    expect(ids(alsoLike(onSale, men, 'shown', NOW))).toEqual(['drop-unisex', 'other-men']);
    const unisex = onSale[2]!;
    expect(ids(alsoLike(onSale, unisex, 'shown', NOW))).toEqual(['men', 'drop-women', 'other-men']);
  });

  it('puts its drop first in its order, then the most recently seen', () => {
    const shown = one('shown-0', { dropId: 'shown', dropPosition: 0 });
    const onSale = [
      shown,
      one('recent', { firstLiveAt: ago(5) }),
      one('shown-2', { dropId: 'shown', dropPosition: 2 }),
      one('older', { firstLiveAt: ago(500) }),
      one('shown-1', { dropId: 'shown', dropPosition: 1 }),
    ];
    expect(ids(alsoLike(onSale, shown, 'shown', NOW))).toEqual(['shown-1', 'shown-2', 'recent', 'older']);
    // A hoodie outside the shown drop: no drop comes first (seen at the same moment: by id, as the home page)
    const recent = onSale[1]!;
    expect(ids(alsoLike(onSale, recent, 'shown', NOW))).toEqual(['shown-0', 'shown-1', 'shown-2', 'older']);
  });

  it('never shows the hoodie itself, and at most 4', () => {
    const onSale = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => one(id, { firstLiveAt: ago(index) }));
    expect(ids(alsoLike(onSale, onSale[0]!, null, NOW))).toEqual(['b', 'c', 'd', 'e']);
  });

  it('puts sold-out hoodies last across the list', () => {
    const shown = one('shown-0', { dropId: 'shown', dropPosition: 0 });
    const onSale = [shown, one('shown-out', { dropId: 'shown', dropPosition: 1, left: false }), one('other', { firstLiveAt: ago(900) })];
    expect(ids(alsoLike(onSale, shown, 'shown', NOW))).toEqual(['other', 'shown-out']);
  });

  it('stays shorter rather than filling with the other audience', () => {
    const women = one('women', { audience: 'women' });
    const onSale = [women, one('women-2', { audience: 'women' }), one('men-1', { audience: 'men' }), one('men-2', { audience: 'men' })];
    expect(ids(alsoLike(onSale, women, null, NOW))).toEqual(['women-2']);
  });
});
