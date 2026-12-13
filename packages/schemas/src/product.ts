import { z } from 'zod'
import type { ColourRef } from './colour.js'
import type { ProductDropState } from './drop.js'

/** The sizes a hoodie can come in, in the order they are shown. */
export const SIZES = ['xs', 's', 'm', 'l', 'xl', 'xxl'] as const
export type Size = (typeof SIZES)[number]

/** Who a hoodie is for; "unisex" is shown to men and to women (D-025). */
export const AUDIENCES = ['men', 'women', 'unisex'] as const
export type Audience = (typeof AUDIENCES)[number]

export const PRODUCT_STATUSES = ['draft', 'live'] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]

/** A size with this many pieces or fewer is running low. */
export const LOW_STOCK = 3
export const MAX_STOCK = 9999
export const MAX_PHOTOS_PER_COLOUR = 8
const MAX_PRICE_MILLIMES = 99_999_000

/** The longest text of each field, in characters. */
export const LIMITS = {
  name: 80,
  line: 80,
  lineSource: 120,
  summary: 200,
  description: 2000,
  fit: 1000,
  care: 1000,
} as const

/**
 * Reads a price typed in dinars ("89", "89,5", "1 200", "89 TND") as whole millimes.
 * Null when it isn't a price above 0.
 */
export function parsePrice(text: string): number | null {
  const compact = text.replace(/\s/g, '').replace(/tnd$/i, '')
  const match = /^(\d{1,9})(?:[.,](\d{1,3}))?$/.exec(compact)
  if (!match) return null
  const millimes = Number(match[1]) * 1000 + Number((match[2] ?? '').padEnd(3, '0'))
  return millimes > 0 && millimes <= MAX_PRICE_MILLIMES ? millimes : null
}

/** Writes a price as the store shows it: "89 TND", "89,500 TND", "1 200 TND"; in English "89.500 TND", "1,200 TND". */
export function formatPrice(millimes: number, language: 'fr' | 'en' = 'fr'): string {
  // In English a comma groups thousands, so the millimes follow a point: "89.500 TND", never read as 89,500
  const [group, point] = language === 'en' ? [',', '.'] : [' ', ',']
  const dinars = String(Math.floor(millimes / 1000)).replace(/\B(?=(\d{3})+$)/g, group)
  const rest = millimes % 1000
  return `${dinars}${rest ? `${point}${String(rest).padStart(3, '0')}` : ''} TND`
}

/** Reads a number of pieces as typed. Null when it isn't a whole number from 0 to 9,999. */
export function parseStock(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const pieces = Number(trimmed)
  return pieces <= MAX_STOCK ? pieces : null
}

export type StockState = 'ok' | 'low' | 'out'

export function stockState(pieces: number): StockState {
  if (pieces === 0) return 'out'
  return pieces <= LOW_STOCK ? 'low' : 'ok'
}

const text = (max: number) => z.string().trim().max(max, `Au plus ${max} caractères.`)
const hasDuplicates = (values: string[]) => new Set(values).size !== values.length

const contentFields = z.object({
  name: text(LIMITS.name).min(1, 'Indique un nom.'),
  priceMillimes: z
    .int('Indique un prix, par exemple 89 ou 89,500.')
    .min(1, 'Indique un prix, par exemple 89 ou 89,500.')
    .max(MAX_PRICE_MILLIMES, 'Ce prix est trop élevé.')
    .nullable(),
  audience: z.enum(AUDIENCES),
  status: z.enum(PRODUCT_STATUSES),
  /** Null when the hoodie carries no line */
  line: text(LIMITS.line).min(1, "Écris la phrase, ou désactive l'option.").nullable(),
  lineSource: text(LIMITS.lineSource),
  summary: text(LIMITS.summary),
  description: text(LIMITS.description),
  fit: text(LIMITS.fit),
  care: text(LIMITS.care),
  sizes: z
    .array(z.enum(SIZES))
    .refine((sizes) => !hasDuplicates(sizes), 'Chaque taille une seule fois.')
    .transform((sizes) => SIZES.filter((size) => sizes.includes(size))),
  colours: z
    .array(
      z.object({
        colourId: z.uuid(),
        photoIds: z.array(z.uuid()).max(MAX_PHOTOS_PER_COLOUR, `${MAX_PHOTOS_PER_COLOUR} photos au maximum par couleur.`),
      }),
    )
    .refine((colours) => !hasDuplicates(colours.map((colour) => colour.colourId)), 'Chaque couleur une seule fois.')
    .refine((colours) => !hasDuplicates(colours.flatMap((colour) => colour.photoIds)), 'Chaque photo une seule fois.'),
})

interface OnlineContent {
  status: ProductStatus
  priceMillimes: number | null
  summary: string
  sizes: Size[]
  colours: { photoIds: string[] }[]
}

/** What a hoodie needs before customers can see it; a draft needs only its name. */
function checkOnline(content: OnlineContent, context: z.RefinementCtx): void {
  if (content.status !== 'live') return
  const missing = (path: (string | number)[], message: string) => context.addIssue({ code: 'custom', path, message })
  if (content.priceMillimes === null) missing(['priceMillimes'], 'Indique un prix, par exemple 89 ou 89,500.')
  if (!content.summary) missing(['summary'], 'Écris une ou deux phrases.')
  if (content.sizes.length === 0) missing(['sizes'], 'Choisis au moins une taille.')
  if (content.colours.length === 0) missing(['colours'], 'Ajoute au moins une couleur.')
  content.colours.forEach((colour, index) => {
    if (colour.photoIds.length === 0) missing(['colours', index, 'photoIds'], 'Ajoute au moins une photo dans chaque couleur.')
  })
}

/** Everything about a hoodie except its stock numbers. */
export const productContentSchema = contentFields.superRefine(checkOnline)
export type ProductContent = z.infer<typeof productContentSchema>

const pieces = z.int().min(0).max(MAX_STOCK).nullable()

/**
 * One number the team changed: `was` is what the page showed (null for a new
 * colour or size), `now` is the new one (null when the colour or size is removed).
 */
export const stockChangeSchema = z
  .object({ colourId: z.uuid(), size: z.enum(SIZES), was: pieces, now: pieces })
  .refine((change) => change.was !== null || change.now !== null, 'A stock change needs a number.')
export type StockChange = z.infer<typeof stockChangeSchema>

const saveFields = contentFields.extend({
  /** Chosen by the page for each save, so that the same save received twice is applied once */
  saveId: z.uuid(),
  stock: z
    .array(stockChangeSchema)
    .refine((changes) => !hasDuplicates(changes.map((change) => `${change.colourId} ${change.size}`)), 'One change per number.'),
})

export const createProductSchema = saveFields.extend({ id: z.uuid() }).superRefine(checkOnline)
export type CreateProductInput = z.infer<typeof createProductSchema>

export const updateProductSchema = saveFields.extend({ version: z.int().min(1) }).superRefine(checkOnline)
export type UpdateProductInput = z.infer<typeof updateProductSchema>

export interface PhotoDto {
  id: string
  width: number
  height: number
  /** Addresses of the photo 480, 960 and 1600px wide */
  urls: { small: string; medium: string; large: string }
}

export interface ProductColourDetail {
  colour: ColourRef
  photos: PhotoDto[]
  stock: Partial<Record<Size, number>>
  /** Pieces in orders to confirm or being prepared: ordered, not sent yet (features/orders.md) */
  toSend: Partial<Record<Size, number>>
}

/** The drop a hoodie comes out with. */
export interface ProductDropRef {
  id: string
  name: string
  releaseAt: string | null
  state: ProductDropState
}

/** A hoodie as the dashboard's form needs it. */
export interface ProductDetail extends Omit<ProductContent, 'colours'> {
  id: string
  /** The end of its address on the store; null until the first time online */
  slug: string | null
  /** Goes up at every save that changes something other than stock numbers */
  version: number
  /** The last saves, to recognise one whose answer was lost */
  recentSaveIds: string[]
  /** When customers could first see it, as an ISO date */
  firstLiveAt: string | null
  drop: ProductDropRef | null
  colours: ProductColourDetail[]
}

/**
 * The status shown in the list: an online hoodie is "ready" until its drop is out,
 * and sold out when it is on sale without any stock.
 */
export type ShownStatus = ProductStatus | 'ready' | 'soldOut'

export interface ProductListItem {
  id: string
  name: string
  line: string | null
  audience: Audience
  priceMillimes: number | null
  status: ShownStatus
  /** The first photo of the first colour */
  photo: PhotoDto | null
  /** Per size, the pieces of all colours together; "low" when one colour runs low */
  stock: { size: Size; total: number; state: StockState }[]
  drop: ProductDropRef | null
}

export interface ProductList {
  items: ProductListItem[]
  total: number
  page: number
  pages: number
}

/** Why a save was refused (409); nothing was saved. */
export type SaveConflict =
  | { reason: 'changed' }
  | { reason: 'stock'; current: { colourId: string; size: Size; stock: number | null }[] }
  | { reason: 'missing'; photoIds: string[]; colourIds: string[] }
  /** A colour or a size removed while an order in progress has it (features/orders.md) */
  | { reason: 'ordersInProgress'; colourIds: string[]; sizes: Size[] }
  /** Deleting a hoodie somebody ordered (features/orders.md) */
  | { reason: 'ordered' }
