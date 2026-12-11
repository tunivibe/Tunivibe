import { describe, expect, it } from 'vitest'
import { cardOf, readShopQuery, viewShop, writeShopQuery, type ShopFilters } from '~/utils/shop'
import { manyHoodies, shopColour, shopHoodie } from '../fixtures/shop'

const men = (fields: Partial<ShopFilters> = {}): ShopFilters => ({ ...readShopQuery({}, 'men'), ...fields })
const names = (view: { cards: { hoodie: { name: string } }[] }) => view.cards.map((card) => card.hoodie.name)

describe('what the shop shows', () => {
  const twoColours = shopHoodie('Deux couleurs', { colours: [shopColour('noir', { m: false, l: true }), shopColour('blanc', { m: true, l: false })] })

  it('hides a hoodie whose chosen colour has no piece left in the chosen size', () => {
    expect(names(viewShop([twoColours], men({ colours: ['noir'], sizes: ['m'] }), 'men'))).toEqual([])
    const [card] = viewShop([twoColours], men({ sizes: ['m'] }), 'men').cards
    expect(card?.colour.key).toBe('blanc')
    expect(card?.soldOut).toBe(false)
  })

  it('shows the chosen colour on the card', () => {
    expect(viewShop([twoColours], men({ colours: ['blanc'] }), 'men').cards[0]?.colour.key).toBe('blanc')
    expect(viewShop([twoColours], men(), 'men').cards[0]?.colour.key).toBe('noir')
    expect(names(viewShop([twoColours], men({ colours: ['gris'] }), 'men'))).toEqual(['Deux couleurs'])
  })

  it('shows the colours that come in several chosen colours, and hides the others', () => {
    const grey = shopHoodie('Gris', { colours: [shopColour('gris')] })
    const view = viewShop([twoColours, grey, shopHoodie('Noir')], men({ colours: ['blanc', 'gris'] }), 'men')
    expect(names(view)).toEqual(['Deux couleurs', 'Gris'])
    expect(view.colours.map((colour) => colour.key)).toEqual(['noir', 'blanc', 'gris'])
  })

  it('looks at a colour with stock first, and calls a hoodie sold out only when its colours looked at have nothing left', () => {
    const firstOut = shopHoodie('Premier épuisé', { colours: [shopColour('noir', { m: false }), shopColour('blanc', { m: true })] })
    const [card] = viewShop([firstOut], men(), 'men').cards
    expect(card).toMatchObject({ soldOut: false, colour: { key: 'blanc' } })
    expect(viewShop([firstOut], men({ colours: ['noir'] }), 'men').cards[0]).toMatchObject({ soldOut: true, colour: { key: 'noir' } })
  })

  it('keeps a Mixte hoodie under both parts of the drop', () => {
    const drop = [shopHoodie('Homme', { audience: 'men' }), shopHoodie('Femme', { audience: 'women' }), shopHoodie('Mixte', { audience: 'unisex' })]
    const base = readShopQuery({}, 'drop')
    expect(names(viewShop(drop, { ...base, part: 'men' }, 'drop'))).toEqual(['Homme', 'Mixte'])
    expect(names(viewShop(drop, { ...base, part: 'women' }, 'drop'))).toEqual(['Femme', 'Mixte'])
    expect(names(viewShop(drop, base, 'drop'))).toEqual(['Homme', 'Femme', 'Mixte'])
  })

  it('filters the price in whole dinars', () => {
    const hoodie = shopHoodie('À 89,500', { price: 89_500 })
    expect(names(viewShop([hoodie], men({ max: 89 }), 'men'))).toEqual(['À 89,500'])
    expect(names(viewShop([hoodie], men({ min: 89, max: 89 }), 'men'))).toEqual(['À 89,500'])
    expect(names(viewShop([hoodie], men({ min: 90 }), 'men'))).toEqual([])
    expect(names(viewShop([hoodie], men({ max: 88 }), 'men'))).toEqual([])
  })

  it('applies a price range given backwards', () => {
    const view = viewShop([shopHoodie('À 89,500', { price: 89_500 })], men({ min: 120, max: 60 }), 'men')
    expect(view.applied).toMatchObject({ min: 60, max: 120 })
    expect(view.total).toBe(1)
  })

  it('hides sold-out pieces only when asked', () => {
    const hoodies = [shopHoodie('Épuisé', { colours: [shopColour('noir', { m: false })] }), shopHoodie('En stock')]
    expect(names(viewShop(hoodies, men(), 'men'))).toEqual(['En stock', 'Épuisé'])
    expect(names(viewShop(hoodies, men({ available: true }), 'men'))).toEqual(['En stock'])
  })

  it('puts sold-out pieces last in every sort', () => {
    const out = shopHoodie('Épuisé', { price: 50_000, seenAt: '2026-12-10T00:00:00.000Z', dropPosition: 0, colours: [shopColour('noir', { m: false })] })
    const left = shopHoodie('En stock', { price: 120_000, seenAt: '2026-12-01T00:00:00.000Z', dropPosition: 1 })
    for (const sort of ['new', 'price-up', 'price-down'] as const) expect(names(viewShop([out, left], men({ sort }), 'men'))).toEqual(['En stock', 'Épuisé'])
    expect(names(viewShop([out, left], readShopQuery({}, 'drop'), 'drop'))).toEqual(['En stock', 'Épuisé'])
  })

  it('sorts by newest, by price both ways and by the drop', () => {
    const a = shopHoodie('A', { price: 90_000, seenAt: '2026-12-01T00:00:00.000Z', dropPosition: 2 })
    const b = shopHoodie('B', { price: 70_000, seenAt: '2026-12-09T00:00:00.000Z', dropPosition: 0 })
    const c = shopHoodie('C', { price: 110_000, seenAt: null, dropPosition: 1 })
    expect(names(viewShop([a, b, c], men({ sort: 'new' }), 'men'))).toEqual(['B', 'A', 'C'])
    expect(names(viewShop([a, b, c], men({ sort: 'price-up' }), 'men'))).toEqual(['B', 'A', 'C'])
    expect(names(viewShop([a, b, c], men({ sort: 'price-down' }), 'men'))).toEqual(['C', 'A', 'B'])
    expect(names(viewShop([a, b, c], readShopQuery({}, 'drop'), 'drop'))).toEqual(['B', 'C', 'A'])
  })

  it('shows 12, then 24', () => {
    const hoodies = manyHoodies(27)
    const first = viewShop(hoodies, men(), 'men')
    expect(first).toMatchObject({ total: 27, hasMore: true })
    expect(first.cards).toHaveLength(12)
    const more = viewShop(hoodies, men({ shown: 24 }), 'men')
    expect(more.cards).toHaveLength(24)
    expect(viewShop(hoodies, men({ shown: 36 }), 'men')).toMatchObject({ total: 27, hasMore: false })
  })

  it('lists the sizes and colours of every hoodie behind the door, and ignores the ones it has not', () => {
    const hoodies = [shopHoodie('S et M', { colours: [shopColour('noir', { s: true, m: false })] }), shopHoodie('XXL', { colours: [shopColour('blanc', { xxl: true })] })]
    const view = viewShop(hoodies, men({ sizes: ['m', 'xs'], colours: ['noir', 'violet'] }), 'men')
    expect(view.sizes).toEqual(['s', 'm', 'xxl'])
    expect(view.colours.map((colour) => colour.nameEn)).toEqual(['Black', 'White'])
    expect(view.applied).toMatchObject({ sizes: ['m'], colours: ['noir'] })
    expect(names(view)).toEqual([])
  })

  it('makes a card of the colour shown', () => {
    const [view] = viewShop([twoColours], men({ colours: ['blanc'] }), 'men').cards
    const card = cardOf(view!)
    expect(card).toMatchObject({ slug: 'deux-couleurs', name: 'Deux couleurs', priceMillimes: 89_000, soldOut: false })
    expect(card.photo).toBe(twoColours.colours[1]!.photo)
    expect(card.second).toBe(twoColours.colours[1]!.second)
    expect(card.colours.map((colour) => colour.nameFr)).toEqual(['Noir', 'Blanc'])
  })
})

describe("the shop's address", () => {
  it('reads and writes the address', () => {
    const query = { size: 'M,L', colour: 'noir', min: '60', max: '120', available: '1', sort: 'price-up', shown: '24' }
    const filters = readShopQuery(query, 'men')
    expect(filters).toEqual({ sizes: ['m', 'l'], colours: ['noir'], min: 60, max: 120, available: true, sort: 'price-up', shown: 24, part: null })
    expect(writeShopQuery(filters, 'men')).toEqual(query)
  })

  it('reads a size or colour sent several times, as the form does without JavaScript', () => {
    expect(readShopQuery({ size: ['l', 'M'], colour: ['noir', 'blanc,noir'] }, 'men')).toMatchObject({ sizes: ['m', 'l'], colours: ['noir', 'blanc'] })
  })

  it('ignores what it does not understand', () => {
    const first = readShopQuery({}, 'men')
    expect(readShopQuery({ size: 'XXXL', min: 'abc', max: '-5', sort: 'drop', part: 'women', shown: 'x', available: 'yes' }, 'men')).toEqual(first)
    expect(first).toEqual({ sizes: [], colours: [], min: null, max: null, available: false, sort: 'new', shown: 12, part: null })
    expect(readShopQuery({}, 'drop')).toMatchObject({ sort: 'drop', part: null })
    expect(readShopQuery({ part: 'women', sort: 'new' }, 'drop')).toMatchObject({ sort: 'new', part: 'women' })
  })

  it('swaps a minimum above the maximum, and rounds what is shown up to a page', () => {
    expect(readShopQuery({ min: '120', max: '60' }, 'men')).toMatchObject({ min: 60, max: 120 })
    expect(readShopQuery({ shown: '13' }, 'men').shown).toBe(24)
    expect(readShopQuery({ shown: '0' }, 'men').shown).toBe(12)
  })

  it('writes nothing for the first view', () => {
    expect(writeShopQuery(readShopQuery({}, 'men'), 'men')).toEqual({})
    expect(writeShopQuery(readShopQuery({}, 'drop'), 'drop')).toEqual({})
    expect(writeShopQuery({ ...readShopQuery({}, 'drop'), part: 'men', sort: 'new' }, 'drop')).toEqual({ part: 'men', sort: 'new' })
  })
})
