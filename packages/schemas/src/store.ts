import { z } from 'zod'
import type { PhotoDto } from './product.js'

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
