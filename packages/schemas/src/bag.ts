import { z } from 'zod'
import { SIZES, type PhotoDto, type Size } from './product.js'

/**
 * The customer's bag (features/bag.md, D-030): its pieces are held 15 minutes from the last one
 * added, 30 minutes at most in all, within limits per size, per bag and per connection.
 */
export const BAG_LIMITS = { holdMinutes: 15, maxHeldMinutes: 30, perSize: 3, perBag: 10, keepDays: 30, actionsPer10Minutes: 60 } as const

/** The bag's secret: 32 random bytes drawn by the browser, in base64url, sent as `X-Bag`. */
export const bagSecretSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)

/** `POST /api/store/bag/lines`: one piece of a size of a colour of a hoodie. */
export const addBagLineSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  colour: z.string().trim().min(1).max(60),
  size: z.enum(SIZES),
})
export type AddBagLineInput = z.infer<typeof addBagLineSchema>

/** `PUT /api/store/bag/lines/:id`: 0 removes the line. */
export const setBagQuantitySchema = z.object({ quantity: z.int().min(0).max(BAG_LIMITS.perSize) })
export type SetBagQuantityInput = z.infer<typeof setBagQuantitySchema>

/**
 * `held`: held for the customer; `notHeld`: its hold ended (or reached its 30 minutes), its pieces
 * still free; `unavailable`: not enough pieces free for its quantity; `gone`: the hoodie isn't on sale.
 */
export type BagLineState = 'held' | 'notHeld' | 'unavailable' | 'gone'

/** Why a piece couldn't be added or raised. */
export type BagRefusal = 'taken' | 'sizeLimit' | 'bagLimit' | 'notOnSale'

/** A line of a hoodie no longer on sale: nothing of the hoodie is given. */
export interface StoreBagLineGone {
  id: string
  quantity: number
  state: 'gone'
}

export interface StoreBagLineShown {
  id: string
  quantity: number
  state: Exclude<BagLineState, 'gone'>
  slug: string
  name: string
  line: string | null
  colour: { key: string; nameFr: string; nameEn: string }
  size: Size
  /** Today's price */
  priceMillimes: number
  /** The colour's first photo */
  photo: PhotoDto | null
  /** False once its 30 minutes of holds are over */
  holdable: boolean
  /** The most it can be raised to: the limit, or fewer when fewer pieces are free */
  max: number
}

export type StoreBagLine = StoreBagLineGone | StoreBagLineShown

/** `GET /api/store/bag`, and the answer of every change. */
export interface StoreBag {
  now: string
  /** When the bag's hold ends; null when nothing is held */
  heldUntil: string | null
  /** The oldest first */
  lines: StoreBagLine[]
  /** Every piece in the bag */
  count: number
  /** The pieces that can be ordered, at today's prices */
  subtotalMillimes: number
}

/** A refusal's answer (409). `own`: the bag already holds that size's last pieces. */
export interface StoreBagRefusal {
  reason: BagRefusal
  own?: boolean
}
