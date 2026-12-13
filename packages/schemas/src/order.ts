import { z } from 'zod'
import { emailSchema } from './auth.js'
import type { StoreBag } from './bag.js'
import type { PhotoDto, Size } from './product.js'

/** The first order (features/orders.md): the checkout, the orders of the team, the delivery. */

/** The 24 governorates, in the order the store lists them. */
export const GOVERNORATES = [
  { key: 'tunis', nameFr: 'Tunis', nameEn: 'Tunis' },
  { key: 'ariana', nameFr: 'Ariana', nameEn: 'Ariana' },
  { key: 'ben-arous', nameFr: 'Ben Arous', nameEn: 'Ben Arous' },
  { key: 'manouba', nameFr: 'La Manouba', nameEn: 'Manouba' },
  { key: 'nabeul', nameFr: 'Nabeul', nameEn: 'Nabeul' },
  { key: 'zaghouan', nameFr: 'Zaghouan', nameEn: 'Zaghouan' },
  { key: 'bizerte', nameFr: 'Bizerte', nameEn: 'Bizerte' },
  { key: 'beja', nameFr: 'Béja', nameEn: 'Beja' },
  { key: 'jendouba', nameFr: 'Jendouba', nameEn: 'Jendouba' },
  { key: 'kef', nameFr: 'Le Kef', nameEn: 'Kef' },
  { key: 'siliana', nameFr: 'Siliana', nameEn: 'Siliana' },
  { key: 'sousse', nameFr: 'Sousse', nameEn: 'Sousse' },
  { key: 'monastir', nameFr: 'Monastir', nameEn: 'Monastir' },
  { key: 'mahdia', nameFr: 'Mahdia', nameEn: 'Mahdia' },
  { key: 'sfax', nameFr: 'Sfax', nameEn: 'Sfax' },
  { key: 'kairouan', nameFr: 'Kairouan', nameEn: 'Kairouan' },
  { key: 'kasserine', nameFr: 'Kasserine', nameEn: 'Kasserine' },
  { key: 'sidi-bouzid', nameFr: 'Sidi Bouzid', nameEn: 'Sidi Bouzid' },
  { key: 'gabes', nameFr: 'Gabès', nameEn: 'Gabes' },
  { key: 'medenine', nameFr: 'Médenine', nameEn: 'Medenine' },
  { key: 'tataouine', nameFr: 'Tataouine', nameEn: 'Tataouine' },
  { key: 'gafsa', nameFr: 'Gafsa', nameEn: 'Gafsa' },
  { key: 'tozeur', nameFr: 'Tozeur', nameEn: 'Tozeur' },
  { key: 'kebili', nameFr: 'Kébili', nameEn: 'Kebili' },
] as const
export type Governorate = (typeof GOVERNORATES)[number]['key']
const governorateKeys = GOVERNORATES.map((one) => one.key) as [Governorate, ...Governorate[]]
export const governorateSchema = z.enum(governorateKeys, 'Choisis un gouvernorat.')
export const governorateName = (key: Governorate, language: 'fr' | 'en' = 'fr'): string => {
  const found = GOVERNORATES.find((one) => one.key === key)!
  return language === 'en' ? found.nameEn : found.nameFr
}

/** A Tunisian phone number as its 8 digits: spaces, dots, dashes and +216 / 00216 in front ignored. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s.-]/g, '').replace(/^(?:\+|00)216/, '')
  return /^[2-9]\d{7}$/.test(digits) ? digits : null
}

/** "22345678" → "22 345 678". */
export const formatPhone = (digits: string): string => `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`

/** The number customers and the team say: 1001 → "TV-1001". */
export const orderLabel = (number: number): string => `TV-${number}`

/** "TV-1001" or "1001" → 1001; anything else → null. */
export function parseOrderLabel(text: string): number | null {
  const match = text.trim().match(/^(?:tv-)?([1-9]\d{0,8})$/i)
  return match ? Number(match[1]) : null
}

export const ORDER_LIMITS = { triesPer10Minutes: 30, pageSize: 50, slipsAtOnce: 50, noteLength: 1000, minReturnDays: 10 } as const

export const ORDER_STATUSES = ['toConfirm', 'beingPrepared', 'onItsWay', 'delivered', 'returned', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]
/** Orders not finished: their sizes are still needed to put pieces back. */
export const IN_PROGRESS: OrderStatus[] = ['toConfirm', 'beingPrepared', 'onItsWay']

export const ORDER_EMAILS = ['received', 'confirmed', 'shipped', 'cancelled', 'team'] as const
export type OrderEmail = (typeof ORDER_EMAILS)[number]

/** The moves of the dashboard, as their routes end. */
export type OrderMove = 'confirm' | 'no-answer' | 'cancel' | 'deliver' | 'return'
export type OrderAction = OrderMove | 'ship' | 'correct-tracking' | 'correct'

/** What the team can do with an order in this status (features/orders.md, "Statuses and moves"). */
export function actionsOf(status: OrderStatus): OrderAction[] {
  if (status === 'toConfirm') return ['confirm', 'no-answer', 'cancel', 'correct']
  if (status === 'beingPrepared') return ['ship', 'cancel', 'correct']
  if (status === 'onItsWay') return ['deliver', 'return', 'correct-tracking']
  return []
}

/**
 * The e-mails that still tell the truth about an order of this status, the only ones the team can send
 * again: a cancelled order never gets "confirmed", nor one on its way "on t'appelle pour confirmer".
 */
export function emailsOf(status: OrderStatus): OrderEmail[] {
  if (status === 'toConfirm') return ['received', 'team']
  if (status === 'beingPrepared') return ['confirmed']
  if (status === 'onItsWay') return ['shipped']
  if (status === 'cancelled') return ['cancelled']
  return []
}

// ——— The customer's details: the checkout's fields, and the team's corrections

const text = (max: number, missing: string, tooLong: string) => z.string().trim().min(1, missing).max(max, tooLong)
export const phoneSchema = z.string().transform((value, context) => {
  const digits = normalizePhone(value)
  if (digits) return digits
  context.addIssue({ code: 'custom', message: 'Indique un numéro tunisien à 8 chiffres.' })
  return z.NEVER
})
const postalCodeSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() || undefined : (value ?? undefined)),
  z.string().regex(/^\d{4}$/, 'Le code postal a 4 chiffres.').optional(),
)

const customerFields = {
  email: emailSchema,
  phone: phoneSchema,
  firstName: text(60, 'Indique le prénom.', 'Un prénom fait au plus 60 caractères.'),
  lastName: text(60, 'Indique le nom.', 'Un nom fait au plus 60 caractères.'),
  address: text(200, "Indique l'adresse.", 'Une adresse fait au plus 200 caractères.'),
  city: text(80, 'Indique la ville.', 'Une ville fait au plus 80 caractères.'),
  governorate: governorateSchema,
  postalCode: postalCodeSchema,
}

/** What the store sends to place an order. */
export const checkoutSchema = z.object({
  /** Drawn by the store for this try: the same key answers the same order */
  key: z.uuid(),
  locale: z.enum(['fr', 'en']),
  ...customerFields,
  /** The total the customer saw */
  totalMillimes: z.number().int().min(0),
})
export type CheckoutInput = z.input<typeof checkoutSchema>
export type CheckoutOrder = z.output<typeof checkoutSchema>

export type CheckoutField = 'email' | 'phone' | 'firstName' | 'lastName' | 'address' | 'city' | 'governorate' | 'postalCode'
const CHECKOUT_FIELDS: CheckoutField[] = ['email', 'phone', 'firstName', 'lastName', 'address', 'city', 'governorate', 'postalCode']

/** The fields the store marks before sending: the same rules as the API's. */
export function checkoutProblems(values: Partial<Record<CheckoutField, string>>): Partial<Record<CheckoutField, 'missing' | 'invalid'>> {
  const problems: Partial<Record<CheckoutField, 'missing' | 'invalid'>> = {}
  for (const field of CHECKOUT_FIELDS) {
    const value = (values[field] ?? '').trim()
    if (!value) {
      if (field !== 'postalCode') problems[field] = 'missing'
      continue
    }
    if (!customerFields[field].safeParse(value).success) problems[field] = 'invalid'
  }
  return problems
}

// ——— The delivery: each governorate belongs to an area with its price and time

export interface StoreDelivery {
  /** From this subtotal, delivery is free; null: never */
  freeFromMillimes: number | null
  /** The governorates that can be delivered to */
  governorates: Partial<Record<Governorate, { area: string; daysFrom: number; daysTo: number; priceMillimes: number }>>
}

export interface DeliveryCost {
  area: string
  daysFrom: number
  daysTo: number
  priceMillimes: number
  free: boolean
}

/** What delivering to this governorate costs for this subtotal; null when it can't be delivered to. */
export function deliveryCost(delivery: StoreDelivery, governorate: Governorate, subtotalMillimes: number): DeliveryCost | null {
  const area = delivery.governorates[governorate]
  if (!area) return null
  const free = delivery.freeFromMillimes !== null && subtotalMillimes >= delivery.freeFromMillimes
  return { area: area.area, daysFrom: area.daysFrom, daysTo: area.daysTo, priceMillimes: free ? 0 : area.priceMillimes, free }
}

// ——— The store's answers

export interface OrderAddress {
  firstName: string
  lastName: string
  address: string
  city: string
  governorate: Governorate
  postalCode: string | null
}

export interface OrderLineCopy {
  name: string
  line: string | null
  colourNameFr: string
  colourNameEn: string
  size: Size
  quantity: number
  priceMillimes: number
}

/** The order just placed, as the "order received" page shows it. */
export interface StoreOrderPlaced {
  number: string
  firstName: string
  email: string
  lines: (OrderLineCopy & { photo: PhotoDto | null })[]
  subtotalMillimes: number
  deliveryMillimes: number
  totalMillimes: number
  delivery: { area: string; daysFrom: number; daysTo: number }
  address: OrderAddress
  /** The shop's contact e-mail, for "Nous contacter à propos de cette commande" */
  contactEmail: string | null
}

export type StoreOrderRefusal =
  | { reason: 'bagChanged'; bag: StoreBag }
  | { reason: 'totalChanged'; subtotalMillimes: number; deliveryMillimes: number; totalMillimes: number }
  | { reason: 'noDelivery' }

// ——— The team's orders

export const ORDER_PERIODS = ['today', '7d', '30d', 'all'] as const
export type OrderPeriod = (typeof ORDER_PERIODS)[number]

export const orderListQuerySchema = z.object({
  status: z.enum([...ORDER_STATUSES, 'all']).default('toConfirm'),
  q: z.string().trim().max(100).optional(),
  period: z.enum(ORDER_PERIODS).default('all'),
  page: z.coerce.number().int().min(1).default(1),
})
export type OrderListQuery = z.input<typeof orderListQuerySchema>

export interface OrderListItem {
  number: string
  placedAt: string
  customer: string
  phone: string
  city: string
  /** Pieces in the order */
  pieces: number
  payment: 'cashOnDelivery'
  status: OrderStatus
  totalMillimes: number
  noAnswers: number
  /** Parcels this phone number refused before */
  refused: number
}

export interface OrderList {
  items: OrderListItem[]
  total: number
  page: number
  pages: number
  counts: Record<OrderStatus | 'all', number>
}

export type OrderEventType =
  | 'placed'
  | 'confirmed'
  | 'noAnswer'
  | 'detailsCorrected'
  | 'cancelled'
  | 'shipped'
  | 'trackingCorrected'
  | 'delivered'
  | 'returned'
  | 'emailFailed'
  | 'emailSent'

export interface OrderDetail {
  number: string
  status: OrderStatus
  placedAt: string
  locale: 'fr' | 'en'
  customer: { firstName: string; lastName: string; email: string; phone: string }
  address: OrderAddress
  lines: (OrderLineCopy & { photo: PhotoDto | null })[]
  payment: 'cashOnDelivery'
  subtotalMillimes: number
  deliveryMillimes: number
  totalMillimes: number
  delivery: { area: string; daysFrom: number; daysTo: number }
  deliveryCompany: { id: string; name: string } | null
  trackingNumber: string | null
  note: string
  earlierOrders: number
  refused: number
  noAnswers: number
  events: { type: OrderEventType; at: string; by: string | null; detail: Record<string, unknown> }[]
  /** The e-mails whose last try failed */
  failedEmails: OrderEmail[]
  actions: OrderAction[]
}

/** One delivery slip. */
export interface OrderSlip {
  number: string
  placedAt: string
  shop: { email: string | null; phone: string | null }
  recipient: { firstName: string; lastName: string; phone: string } & Omit<OrderAddress, 'firstName' | 'lastName'>
  lines: OrderLineCopy[]
  /** What the courier collects */
  toCollectMillimes: number
  deliveryCompany: string | null
  trackingNumber: string | null
}

const fromSchema = z.enum(ORDER_STATUSES)
export const orderMoveSchema = z.object({ from: fromSchema })
export const shipSchema = z.object({
  from: fromSchema,
  companyId: z.uuid('Choisis un transporteur.'),
  trackingNumber: z.string().trim().min(1, 'Indique le numéro de suivi.').max(60, 'Un numéro de suivi fait au plus 60 caractères.'),
})
export const noteSchema = z.object({ note: z.string().trim().max(ORDER_LIMITS.noteLength, 'Une note fait au plus 1 000 caractères.') })
export const correctOrderSchema = z.object({ from: fromSchema, ...customerFields })
export type ShipInput = z.input<typeof shipSchema>
export type CorrectOrderInput = z.input<typeof correctOrderSchema>
