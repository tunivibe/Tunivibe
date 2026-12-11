import type { Audience, Size, StoreShop, StoreShopColour, StoreShopHoodie } from '@tunivibe/schemas'
import { photo } from './home'

const NAMES: Record<string, [string, string, string]> = {
  noir: ['Noir', 'Black', '#1C1C1E'],
  blanc: ['Blanc', 'White', '#F4F1EA'],
  gris: ['Gris', 'Grey', '#8A8580'],
}

/** A colour of a shop hoodie; `stock` says, per size the hoodie comes in, whether a piece is left. */
export const shopColour = (key: string, stock: Partial<Record<Size, boolean>> = { s: true, m: true, l: true }, slug = key): StoreShopColour => {
  const [nameFr, nameEn, hex] = NAMES[key] ?? [key, key, '#000000']
  return {
    key,
    nameFr,
    nameEn,
    hex,
    photo: photo(`${slug}-${key}-1`),
    second: photo(`${slug}-${key}-2`),
    sizes: (Object.entries(stock) as [Size, boolean][]).map(([size, inStock]) => ({ size, inStock })),
  }
}

interface Fields {
  colours?: StoreShopColour[]
  price?: number
  audience?: Audience
  seenAt?: string | null
  dropPosition?: number | null
  isNew?: boolean
  line?: string | null
}

/** A hoodie behind one of the shop's doors. Price in millimes. */
export const shopHoodie = (name: string, { colours, price = 89_000, audience = 'men', seenAt = null, dropPosition = null, isNew = false, line = null }: Fields = {}): StoreShopHoodie => {
  const slug = name.toLowerCase().replace(/\W+/g, '-')
  return { slug, name, priceMillimes: price, line, audience, seenAt, dropPosition, isNew, colours: colours ?? [shopColour('noir', undefined, slug)] }
}

/** `count` hoodies seen one day apart, the first the most recent. */
export const manyHoodies = (count: number) =>
  Array.from({ length: count }, (_, index) => shopHoodie(`Sweat ${index + 1}`, { seenAt: new Date(Date.UTC(2026, 11, 30 - index)).toISOString() }))

/** The shop's answer for a door. */
export const shopAnswer = (hoodies: StoreShopHoodie[], fields: Partial<StoreShop> = {}): StoreShop => ({
  now: '2026-12-11T12:00:00.000Z',
  drop: null,
  next: null,
  hoodies,
  ...fields,
})
