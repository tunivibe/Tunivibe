import type { Size, StoreHoodieColour, StoreHoodieDetail, StoreHoodiePage, StoreShopHoodie } from '@tunivibe/schemas'
import { photo } from './home'

const NAMES: Record<string, [string, string, string]> = {
  noir: ['Noir', 'Black', '#1C1C1E'],
  blanc: ['Blanc', 'White', '#F4F1EA'],
  camel: ['Camel', 'Camel', '#A8714F'],
}

/** A colour of the hoodie page, with `photos` photos and, per size, whether a piece is left. */
export const hoodieColour = (key: string, stock: Partial<Record<Size, boolean>> = { s: true, m: true, l: true }, photos = 2): StoreHoodieColour => {
  const [nameFr, nameEn, hex] = NAMES[key] ?? [key, key, '#000000']
  return {
    key,
    nameFr,
    nameEn,
    hex,
    photos: Array.from({ length: photos }, (_, index) => photo(`${key}-${index + 1}`)),
    sizes: (Object.entries(stock) as [Size, boolean][]).map(([size, inStock]) => ({ size, inStock })),
  }
}

export const hoodieDetail = (fields: Partial<StoreHoodieDetail> = {}): StoreHoodieDetail => ({
  slug: 'sweat-noir',
  name: 'Sweat Noir',
  priceMillimes: 89_500,
  line: 'Ma phrase à moi',
  lineSource: 'La rue',
  audience: 'men',
  summary: 'Un hoodie en coton épais.',
  description: 'Coton 400 g.\nFait en Tunisie.',
  fit: 'Coupe large.',
  care: 'Lavage à 30°.',
  colours: [hoodieColour('noir', { s: true, m: false, l: true }, 3), hoodieColour('blanc', { s: false, m: true, l: true }, 1)],
  ...fields,
})

export const hoodiePage = (hoodie: StoreHoodieDetail = hoodieDetail(), alsoLike: StoreShopHoodie[] = []): StoreHoodiePage => ({
  now: '2026-12-12T12:00:00.000Z',
  hoodie,
  alsoLike,
})
