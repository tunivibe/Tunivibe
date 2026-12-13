import { z } from 'zod'
import type { ProductListItem } from './product.js'

/** The longest text of each field, in characters. */
export const DROP_LIMITS = { name: 60, intro: 160 } as const
/** The hour proposed with a day. */
export const DEFAULT_HOUR = '18:00'
const MAX_HOODIES = 200

const MINUTE_MS = 60_000
/** Tunisia is one hour ahead of UTC all year: no summer time since 2009. */
const TUNIS_AHEAD_MS = 60 * MINUTE_MS

/**
 * The moment of a day ("2026-12-18") and an hour ("18:00") in Tunisia, as an ISO date.
 * Null when they aren't a real day and hour. The computer's own time zone plays no part.
 */
export function tunisMoment(day: string, hour: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(hour)) return null
  const asUtc = new Date(`${day}T${hour}:00.000Z`)
  if (Number.isNaN(asUtc.getTime())) return null
  const moment = new Date(asUtc.getTime() - TUNIS_AHEAD_MS).toISOString()
  // 30 February would have become 2 March, and 24:00 the next day
  const read = tunisParts(moment)
  return read.day === day && read.hour === hour ? moment : null
}

/** The day and hour in Tunisia of a moment. */
export function tunisParts(moment: string): { day: string; hour: string } {
  const inTunis = new Date(new Date(moment).getTime() + TUNIS_AHEAD_MS).toISOString()
  return { day: inTunis.slice(0, 10), hour: inTunis.slice(11, 16) }
}

const text = (max: number) => z.string().trim().max(max, `Au plus ${max} caractères.`)
const ids = z
  .array(z.uuid())
  .max(MAX_HOODIES)
  .refine((list) => new Set(list).size === list.length, 'Chaque hoodie une seule fois.')

const contentFields = z.object({
  name: text(DROP_LIMITS.name).min(1, 'Indique un nom.'),
  /** One sentence for the home page; without an English one, the French one is shown */
  introFr: text(DROP_LIMITS.intro),
  introEn: text(DROP_LIMITS.intro),
  /** When it comes out, on a whole minute; null without a date */
  releaseAt: z.iso
    .datetime()
    .refine((moment) => new Date(moment).getTime() % MINUTE_MS === 0, 'Choisis une minute entière.')
    .nullable(),
  /** Whether the store shows its name, its sentence and the time left before it comes out */
  announced: z.boolean(),
  /** Its hoodies, in the order the store shows them */
  productIds: ids,
})

function checkAnnouncement(content: { announced: boolean; releaseAt: string | null }, context: z.RefinementCtx): void {
  if (content.announced && content.releaseAt === null) {
    context.addIssue({ code: 'custom', path: ['announced'], message: "Choisis d'abord une date." })
  }
}

/** Everything about a drop (features/drops.md). */
export const dropContentSchema = contentFields.superRefine(checkAnnouncement)
export type DropContent = z.infer<typeof dropContentSchema>

const saveFields = contentFields.extend({
  /** Chosen by the page for each save, so that the same save received twice is applied once */
  saveId: z.uuid(),
  /** The hoodies on sale that the person agreed to hide until the release */
  hides: ids,
})

export const createDropSchema = saveFields.extend({ id: z.uuid() }).superRefine(checkAnnouncement)
export type CreateDropInput = z.infer<typeof createDropSchema>

export const updateDropSchema = saveFields
  .extend({
    version: z.int().min(1),
    /** Whether the drop was out when the page last read it: the same changes don't mean the same before and after */
    out: z.boolean(),
  })
  .superRefine(checkAnnouncement)
export type UpdateDropInput = z.infer<typeof updateDropSchema>

/**
 * Never stored: without a date, its time hasn't come, its time has passed with nothing
 * online, the one the store shows, or out and no longer shown.
 */
export type DropStatus = 'undated' | 'planned' | 'waiting' | 'live' | 'ended'

/** The same for one of its hoodies, which only needs to know this much; "planned" also without a date. */
export type ProductDropState = 'planned' | 'waiting' | 'out'

export interface DropListItem {
  id: string
  name: string
  introFr: string
  releaseAt: string | null
  /** When it came out; null while it isn't out */
  outAt: string | null
  announced: boolean
  status: DropStatus
  /** How many hoodies it has, and how many of them are drafts */
  hoodies: number
  drafts: number
  /** Pieces of its hoodies in orders neither cancelled nor returned (features/orders.md) */
  piecesSold: number
  /** Pieces of its hoodies left to sell */
  piecesLeft: number
}

/** A drop as the dashboard's form needs it. */
export interface DropDetail extends Omit<DropContent, 'productIds'> {
  id: string
  /** Goes up at every save */
  version: number
  /** The last saves, to recognise one whose answer was lost */
  recentSaveIds: string[]
  status: DropStatus
  /** When it came out; null while it isn't out */
  outAt: string | null
  hoodies: ProductListItem[]
}

/** Why a save or a deletion was refused (409); nothing was changed. */
export type DropConflict =
  /** Someone else saved the drop */
  | { reason: 'changed' }
  /** It came out meanwhile */
  | { reason: 'out' }
  /** Another drop has this name */
  | { reason: 'taken' }
  /** Another drop comes out at that minute; here is its name */
  | { reason: 'sameTime'; drop: string }
  /** These hoodies were deleted */
  | { reason: 'missing'; productIds: string[] }
  /** These hoodies are in another drop; here is its name */
  | { reason: 'elsewhere'; hoodies: { id: string; drop: string }[] }
  /** These hoodies are on sale, and nobody agreed to hide them */
  | { reason: 'onSale'; productIds: string[] }
