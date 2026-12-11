import type { WholeProduct } from '../products/products.service.js';
import { chooseSides, homeOrder } from './order.js';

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
