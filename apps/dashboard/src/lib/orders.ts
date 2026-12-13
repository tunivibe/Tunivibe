import type { CorrectOrderInput, OrderDetail, OrderEmail, OrderList, OrderMove, OrderPeriod, OrderSlip, OrderStatus, ShipInput } from '@tunivibe/schemas'
import { apiFetch, SAVE_TIMEOUT_MS, withTimeout } from './api'

/** The team's orders (features/orders.md, "The team: Commandes"). */

export const statusLabels: Record<OrderStatus, string> = {
  toConfirm: 'À confirmer',
  beingPrepared: 'En préparation',
  onItsWay: 'En route',
  delivered: 'Livrée',
  returned: 'Retournée',
  cancelled: 'Annulée',
}
/** The list's tabs, in the design's order */
export const tabs: { status: OrderStatus | 'all'; label: string; word: string }[] = [
  { status: 'all', label: 'Toutes', word: 'toutes' },
  { status: 'toConfirm', label: 'À confirmer', word: 'a-confirmer' },
  { status: 'beingPrepared', label: 'En préparation', word: 'en-preparation' },
  { status: 'onItsWay', label: 'En route', word: 'en-route' },
  { status: 'delivered', label: 'Livrées', word: 'livrees' },
  { status: 'returned', label: 'Retournées', word: 'retournees' },
  { status: 'cancelled', label: 'Annulées', word: 'annulees' },
]
export const periods: { period: OrderPeriod; label: string; word: string }[] = [
  { period: 'all', label: 'Tout', word: '' },
  { period: 'today', label: "Aujourd'hui", word: 'aujourdhui' },
  { period: '7d', label: '7 derniers jours', word: '7j' },
  { period: '30d', label: '30 derniers jours', word: '30j' },
]

export interface OrdersQuery {
  status: OrderStatus | 'all'
  q: string
  period: OrderPeriod
  page: number
}

const base = '/admin/orders'
const inTime = <T>(path: string, init?: RequestInit): Promise<T> => withTimeout(SAVE_TIMEOUT_MS, (signal) => apiFetch<T>(path, { ...init, signal }))
const post = (body?: unknown): RequestInit => ({ method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
const put = (body: unknown): RequestInit => ({ method: 'PUT', body: JSON.stringify(body) })

/** The query as the API reads it: only what isn't the default. */
function paramsOf(query: Omit<OrdersQuery, 'page'> & { page?: number }): string {
  const params = new URLSearchParams({ status: query.status })
  if (query.q.trim()) params.set('q', query.q.trim())
  if (query.period !== 'all') params.set('period', query.period)
  if (query.page && query.page > 1) params.set('page', String(query.page))
  return params.toString()
}

export const listOrders = (query: OrdersQuery): Promise<OrderList> => apiFetch(`${base}?${paramsOf(query)}`)
export const getOrder = (number: string): Promise<OrderDetail> => inTime(`${base}/${encodeURIComponent(number)}`)
export const moveOrder = (number: string, move: OrderMove, from: OrderStatus): Promise<OrderDetail> => inTime(`${base}/${encodeURIComponent(number)}/${move}`, post({ from }))
export const shipOrder = (number: string, body: ShipInput): Promise<OrderDetail> => inTime(`${base}/${encodeURIComponent(number)}/ship`, post(body))
export const saveNote = (number: string, note: string): Promise<OrderDetail> => inTime(`${base}/${encodeURIComponent(number)}/note`, put({ note }))
export const correctOrder = (number: string, body: CorrectOrderInput): Promise<OrderDetail> => inTime(`${base}/${encodeURIComponent(number)}/details`, put(body))
export const resendEmail = (number: string, email: OrderEmail): Promise<{ sent: boolean }> => inTime(`${base}/${encodeURIComponent(number)}/emails/${email}`, post())
export const orderSlips = (numbers: string[]): Promise<OrderSlip[]> => inTime(`${base}/slips?numbers=${numbers.map(encodeURIComponent).join(',')}`)

/**
 * The orders the list shows, as a CSV file. Reading it as text drops its UTF-8 mark,
 * which French Excel needs to keep the accents: it is put back.
 */
export async function exportOrders(query: Omit<OrdersQuery, 'page'>): Promise<Blob> {
  const text = await inTime<string>(`${base}/export?${paramsOf(query)}`)
  return new Blob([text.startsWith('﻿') ? text : `﻿${text}`], { type: 'text/csv;charset=utf-8' })
}
