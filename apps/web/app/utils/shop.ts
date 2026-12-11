import { SHOP_LIMITS, SIZES, type ShopDoor, type Size, type StoreHoodie, type StoreShopColour, type StoreShopHoodie } from '@tunivibe/schemas'
import type { LocationQuery } from 'vue-router'

/**
 * What the shop shows, from its hoodies and its filters (features/shop.md, "The filters").
 * One function for the server's first drawing and for the browser.
 */

export const SHOP_SORTS = ['new', 'price-up', 'price-down', 'drop'] as const
export type ShopSort = (typeof SHOP_SORTS)[number]
export type ShopPart = 'men' | 'women'

export interface ShopFilters {
  sizes: Size[]
  /** Colour keys */
  colours: string[]
  /** Whole dinars */
  min: number | null
  max: number | null
  /** Hide the hoodies with nothing left */
  available: boolean
  sort: ShopSort
  /** How many hoodies are shown: a whole number of pages */
  shown: number
  /** Nouveau drop only: Homme or Femme */
  part: ShopPart | null
}

export interface ShopCardView {
  hoodie: StoreShopHoodie
  /** The colour the card shows */
  colour: StoreShopColour
  /** No piece left in the colours looked at */
  soldOut: boolean
}

export interface ShopView {
  cards: ShopCardView[]
  /** Hoodies matching the filters */
  total: number
  hasMore: boolean
  /** The sizes and colours of every hoodie behind the door, for the filters */
  sizes: Size[]
  colours: Omit<StoreShopColour, 'photo' | 'second' | 'sizes'>[]
  /** The filters as applied: without the sizes and colours nobody here has */
  applied: ShopFilters
}

const firstSort = (door: ShopDoor): ShopSort => (door === 'drop' ? 'drop' : 'new')

/** Every value of a key, whether sent once, several times, or as a comma list. */
const valuesOf = (query: LocationQuery, key: string): string[] => {
  const raw = query[key]
  const list = Array.isArray(raw) ? raw : [raw]
  return list.flatMap((value) => (typeof value === 'string' ? value.split(',') : [])).map((value) => value.trim()).filter(Boolean)
}
const valueOf = (query: LocationQuery, key: string): string | undefined => valuesOf(query, key)[0]
const wholeNumber = (value: string | undefined): number | null => (value !== undefined && /^\d{1,9}$/.test(value) ? Number(value) : null)
const unique = <T>(values: T[]) => [...new Set(values)]

/** A price range given backwards ("De" above "À") is read the right way round. */
export function withPriceInOrder(filters: ShopFilters): ShopFilters {
  const { min, max } = filters
  return min !== null && max !== null && min > max ? { ...filters, min: max, max: min } : filters
}

/** The filters an address asks for. What doesn't make sense is ignored. */
export function readShopQuery(query: LocationQuery, door: ShopDoor): ShopFilters {
  const asked = valuesOf(query, 'size').map((size) => size.toLowerCase())
  const sort = valueOf(query, 'sort')
  const part = valueOf(query, 'part')
  const shown = wholeNumber(valueOf(query, 'shown')) ?? 0
  return withPriceInOrder({
    sizes: SIZES.filter((size) => asked.includes(size)),
    colours: unique(valuesOf(query, 'colour').map((key) => key.toLowerCase())),
    min: wholeNumber(valueOf(query, 'min')),
    max: wholeNumber(valueOf(query, 'max')),
    available: valueOf(query, 'available') === '1',
    sort: SHOP_SORTS.includes(sort as ShopSort) && (sort !== 'drop' || door === 'drop') ? (sort as ShopSort) : firstSort(door),
    shown: Math.max(SHOP_LIMITS.page, Math.ceil(shown / SHOP_LIMITS.page) * SHOP_LIMITS.page),
    part: door === 'drop' && (part === 'men' || part === 'women') ? part : null,
  })
}

/** The address of these filters: only what differs from the first view. */
export function writeShopQuery(filters: ShopFilters, door: ShopDoor): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.part && door === 'drop') query.part = filters.part
  if (filters.sizes.length) query.size = filters.sizes.map((size) => size.toUpperCase()).join(',')
  if (filters.colours.length) query.colour = filters.colours.join(',')
  if (filters.min !== null) query.min = String(filters.min)
  if (filters.max !== null) query.max = String(filters.max)
  if (filters.available) query.available = '1'
  if (filters.sort !== firstSort(door)) query.sort = filters.sort
  if (filters.shown > SHOP_LIMITS.page) query.shown = String(filters.shown)
  return query
}

const hasStock = (colour: StoreShopColour, sizes: Size[]) => colour.sizes.some((entry) => entry.inStock && (sizes.length === 0 || sizes.includes(entry.size)))

const byNewest = (a: StoreShopHoodie, b: StoreShopHoodie) => (b.seenAt ? Date.parse(b.seenAt) : 0) - (a.seenAt ? Date.parse(a.seenAt) : 0)
const SORTS: Record<ShopSort, (a: StoreShopHoodie, b: StoreShopHoodie) => number> = {
  new: byNewest,
  'price-up': (a, b) => a.priceMillimes - b.priceMillimes,
  'price-down': (a, b) => b.priceMillimes - a.priceMillimes,
  drop: (a, b) => (a.dropPosition ?? Number.MAX_SAFE_INTEGER) - (b.dropPosition ?? Number.MAX_SAFE_INTEGER),
}

/**
 * The cards to show. The shop follows the chosen colours: a hoodie is looked at only in
 * those of its colours (all of them when none is chosen), for sizes, sold out and the card.
 */
export function viewShop(hoodies: StoreShopHoodie[], filters: ShopFilters, door: ShopDoor): ShopView {
  const sizes = SIZES.filter((size) => hoodies.some((hoodie) => hoodie.colours.some((colour) => colour.sizes.some((entry) => entry.size === size))))
  const colours = unique(hoodies.flatMap((hoodie) => hoodie.colours.map((colour) => colour.key))).map((key) => {
    const { nameFr, nameEn, hex } = hoodies.flatMap((hoodie) => hoodie.colours).find((colour) => colour.key === key)!
    return { key, nameFr, nameEn, hex }
  })
  const applied: ShopFilters = {
    ...withPriceInOrder(filters),
    sizes: filters.sizes.filter((size) => sizes.includes(size)),
    colours: filters.colours.filter((key) => colours.some((colour) => colour.key === key)),
    part: door === 'drop' ? filters.part : null,
  }

  const matching = hoodies.flatMap((hoodie): ShopCardView[] => {
    if (applied.part && hoodie.audience !== applied.part && hoodie.audience !== 'unisex') return []
    const lookedAt = applied.colours.length ? hoodie.colours.filter((colour) => applied.colours.includes(colour.key)) : hoodie.colours
    const withPiece = lookedAt.find((colour) => hasStock(colour, applied.sizes))
    if (applied.sizes.length && !withPiece) return []
    const colour = withPiece ?? lookedAt[0]
    if (!colour) return []
    const soldOut = !lookedAt.some((one) => hasStock(one, []))
    if (applied.available && soldOut) return []
    const dinars = Math.floor(hoodie.priceMillimes / 1000)
    if ((applied.min !== null && dinars < applied.min) || (applied.max !== null && dinars > applied.max)) return []
    return [{ hoodie, colour, soldOut }]
  })

  const sorted = matching
    .map((card, index) => ({ card, index }))
    .sort((a, b) => Number(a.card.soldOut) - Number(b.card.soldOut) || SORTS[applied.sort](a.card.hoodie, b.card.hoodie) || a.index - b.index)
    .map(({ card }) => card)

  return { cards: sorted.slice(0, applied.shown), total: sorted.length, hasMore: sorted.length > applied.shown, sizes, colours, applied }
}

/** The hoodie card of the colour shown. */
export const cardOf = ({ hoodie, colour, soldOut }: ShopCardView): StoreHoodie => ({
  slug: hoodie.slug,
  name: hoodie.name,
  priceMillimes: hoodie.priceMillimes,
  line: hoodie.line,
  colours: hoodie.colours.map(({ nameFr, nameEn, hex }) => ({ nameFr, nameEn, hex })),
  photo: colour.photo,
  second: colour.second,
  soldOut,
})
