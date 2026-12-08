import { tunisParts, type CreateDropInput, type DropConflict, type DropDetail, type DropListItem, type DropStatus, type UpdateDropInput } from '@tunivibe/schemas'
import { apiFetch, refusalOf, SAVE_TIMEOUT_MS, withTimeout } from './api'

/** The drops, as the dashboard asks the API for them and writes their dates (features/drops.md). */

export const dropStatusLabels: Record<DropStatus, string> = {
  undated: 'Sans date',
  planned: 'Prévu',
  waiting: 'En attente',
  live: 'En cours',
  ended: 'Terminé',
}

const drops = '/admin/drops'
const send = (method: 'POST' | 'PUT', body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })
const inTime = (path: string, init?: RequestInit): Promise<DropDetail> => withTimeout(SAVE_TIMEOUT_MS, (signal) => apiFetch(path, { ...init, signal }))

export const listDrops = (): Promise<DropListItem[]> => apiFetch(drops)
export const getDrop = (id: string): Promise<DropDetail> => inTime(`${drops}/${encodeURIComponent(id)}`)
export const createDrop = (body: CreateDropInput): Promise<DropDetail> => inTime(drops, send('POST', body))
export const updateDrop = (id: string, body: UpdateDropInput): Promise<DropDetail> => inTime(`${drops}/${id}`, send('PUT', body))
export const deleteDrop = (id: string): Promise<void> => apiFetch(`${drops}/${id}`, { method: 'DELETE' })
/** Why a save or a deletion was refused because something changed meanwhile, or null for any other failure. */
export const dropConflictOf = (error: unknown): DropConflict | null => refusalOf<DropConflict>(error)

// ——— Dates in words, always in Tunisian time, whatever the computer's own clock says

const inTunis = (moment: string | Date, options: Intl.DateTimeFormatOptions) =>
  new Date(moment).toLocaleDateString('fr-FR', { ...options, timeZone: 'Africa/Tunis' })
export const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** "Ven. 18 déc. 2026" */
export const releaseDay = (moment: string): string => capitalized(inTunis(moment, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))

/** "18:00" */
export const releaseHour = (moment: string): string => tunisParts(moment).hour

/** "vendredi 18 décembre à 18:00", with the year when it isn't this one. */
export function releaseWords(moment: string, now: Date): string {
  const yearOf = (one: string) => tunisParts(one).day.slice(0, 4)
  const isThisYear = yearOf(moment) === yearOf(now.toISOString())
  const day = inTunis(moment, { weekday: 'long', day: 'numeric', month: 'long', ...(isThisYear ? {} : { year: 'numeric' }) })
  return `${day.replace(/ 1 /, ' 1er ')} à ${releaseHour(moment)}`
}

/** "dans 10 jours", counted in Tunisian days; empty once it has passed. */
export function releaseIn(moment: string, now: Date): string {
  if (new Date(moment) <= now) return ''
  const dayOf = (one: string) => Date.parse(tunisParts(one).day)
  const days = Math.round((dayOf(moment) - dayOf(now.toISOString())) / 86_400_000)
  if (days === 0) return "aujourd'hui"
  return days === 1 ? 'demain' : `dans ${days} jours`
}
