import { z } from 'zod'
import type { Audience, PhotoDto, Size } from './product.js'

/**
 * What the store's public routes answer (features/home.md). Only hoodies on sale ever
 * appear, and of the next drop only what the team chose to announce.
 */

/** Hoodies in the home page's drop row, and lines in its burgundy section. */
export const HOME_LIMITS = { hoodies: 4, lines: 3 } as const

/** `GET /api/store/home?near=<slug>`: the hoodie of the close-up, when the page has one. */
export const storeHomeQuerySchema = z.object({ near: z.string().trim().min(1).max(120).optional() })
export type StoreHomeQuery = z.infer<typeof storeHomeQuerySchema>

/** A colour of a hoodie, in both languages. */
export interface StoreColour {
  nameFr: string
  nameEn: string
  /** As #RRGGBB */
  hex: string
}

/** A hoodie on sale, as a card shows it. */
export interface StoreHoodie {
  /** The end of its address on the store */
  slug: string
  name: string
  priceMillimes: number
  line: string | null
  colours: StoreColour[]
  /** The first photo of the first colour */
  photo: PhotoDto | null
  /** The second photo of the first colour, shown when pointing at the card */
  second: PhotoDto | null
  /** No piece left in any colour or size */
  soldOut: boolean
}

/** A hoodie on sale that carries a line. */
export interface StoreLine {
  slug: string
  name: string
  line: string
  /** Where the line comes from; empty when the team didn't say */
  lineSource: string
  photo: PhotoDto | null
}

/** A drop, as customers may read it. */
export interface StoreDrop {
  name: string
  introFr: string
  introEn: string
}

/** The next drop: only what was announced, never its hoodies. */
export interface StoreAnnouncement extends StoreDrop {
  /** When it comes out, as an ISO moment */
  releaseAt: string
}

/** `GET /api/store/next-drop` */
export interface StoreNextDrop {
  /** The API's clock, so the countdown doesn't depend on the visitor's */
  now: string
  next: StoreAnnouncement | null
}

/** `GET /api/store/home` */
export interface StoreHome {
  now: string
  /** The drop the store shows, with its first hoodies on sale in its order */
  shown: (StoreDrop & { hoodies: StoreHoodie[] }) | null
  /** Without a shown drop: the hoodies on sale seen most recently */
  latest: StoreHoodie[]
  next: StoreAnnouncement | null
  lines: StoreLine[]
  /** The main photo for Homme and for Femme */
  sides: { men: PhotoDto | null; women: PhotoDto | null }
  /** The close-up's hoodie, when it was asked for and is on sale */
  near: { slug: string; name: string; priceMillimes: number } | null
}

/** The shop's pages: hoodies shown at a time, and how long a hoodie without a drop is new (features/shop.md). */
export const SHOP_LIMITS = { page: 12, newDays: 14 } as const

/** The shop's three doors: Homme, Femme and Nouveau drop. */
export const SHOP_DOORS = ['men', 'women', 'drop'] as const
export type ShopDoor = (typeof SHOP_DOORS)[number]

/** `GET /api/store/hoodies?for=men|women|drop` */
export const storeShopQuerySchema = z.object({ for: z.enum(SHOP_DOORS) })
export type StoreShopQuery = z.infer<typeof storeShopQuerySchema>

/** A colour of a hoodie in the shop, with its own photos and stock: the shop follows the chosen colour. */
export interface StoreShopColour {
  /** The shared colour's key, also used in the shop's address */
  key: string
  nameFr: string
  nameEn: string
  /** As #RRGGBB */
  hex: string
  photo: PhotoDto | null
  second: PhotoDto | null
  /** Every size the hoodie comes in, in order, and whether this colour has a piece left in it */
  sizes: { size: Size; inStock: boolean }[]
}

/** A hoodie on sale behind one of the shop's doors. */
export interface StoreShopHoodie {
  slug: string
  name: string
  priceMillimes: number
  line: string | null
  audience: Audience
  /** When customers first saw it, as an ISO moment */
  seenAt: string | null
  /** Its place in the shown drop, behind the Nouveau drop door only */
  dropPosition: number | null
  /** In the shown drop, or without a drop and seen in the last 14 days */
  isNew: boolean
  colours: StoreShopColour[]
}

/** `GET /api/store/hoodies` */
export interface StoreShop {
  now: string
  /** The drop the store shows, behind the Nouveau drop door; otherwise null */
  drop: StoreDrop | null
  next: StoreAnnouncement | null
  hoodies: StoreShopHoodie[]
}

/** The hoodie page: the hoodies of "Tu aimeras aussi" (features/hoodie-page.md). */
export const HOODIE_PAGE_LIMITS = { alsoLike: 4 } as const

/** `GET /api/store/hoodies/:slug` */
export const storeHoodieParamsSchema = z.object({ slug: z.string().trim().min(1).max(120) })
export type StoreHoodieParams = z.infer<typeof storeHoodieParamsSchema>

/** A colour of the hoodie page: every photo of it, in order, and its stock per size. */
export type StoreHoodieColour = Omit<StoreShopColour, 'photo' | 'second'> & { photos: PhotoDto[] }

/** A hoodie on sale, as its page shows it. Its texts are in French only (D-015). */
export interface StoreHoodieDetail {
  slug: string
  name: string
  priceMillimes: number
  line: string | null
  /** Where the line comes from; empty when the team didn't say */
  lineSource: string
  audience: Audience
  /** "En bref" */
  summary: string
  description: string
  fit: string
  care: string
  colours: StoreHoodieColour[]
}

/** `GET /api/store/hoodies/:slug` */
export interface StoreHoodiePage {
  now: string
  hoodie: StoreHoodieDetail
  /** "Tu aimeras aussi": up to 4 hoodies its shop page would show */
  alsoLike: StoreShopHoodie[]
}
