import { tunisParts } from '@tunivibe/schemas'

/** The store's two languages. */
export type StoreLanguage = 'fr' | 'en'

// Written out rather than taken from Intl, so the server and every browser write the same words
const WORDS = {
  fr: {
    days: ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
    shortDays: ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'],
    months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    shortMonths: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
    at: 'à',
    units: ['j', 'h', 'min', 's'],
  },
  en: {
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    shortDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    shortMonths: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    at: 'at',
    units: ['d', 'h', 'min', 's'],
  },
} as const

/**
 * When a drop comes out, in Tunisian time whatever the computer's zone (features/home.md):
 * "Vendredi 18 décembre à 18:00", short "Ven. 18 déc. à 18:00".
 */
export function formatDropMoment(iso: string, language: StoreLanguage, form: 'long' | 'short'): string {
  const { day, hour } = tunisParts(iso)
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay()
  const words = WORDS[language]
  const days = form === 'long' ? words.days : words.shortDays
  const months = form === 'long' ? words.months : words.shortMonths
  const number = language === 'fr' && date === 1 ? '1er' : String(date)
  return `${days[weekday]} ${number} ${months[month - 1]} ${words.at} ${hour}`
}

/** Milliseconds until a moment, by the given clock; never below 0. */
export function timeLeft(target: string, now: number): number {
  return Math.max(0, Date.parse(target) - now)
}

/** The time left as its numbers and units, the first one not padded; the larger units only when they aren't 0. */
export function timeLeftParts(ms: number, language: StoreLanguage): { value: string; unit: string }[] {
  const seconds = Math.floor(ms / 1000)
  const parts = [Math.floor(seconds / 86_400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
  const largest = parts.findIndex((part) => part > 0)
  const first = largest === -1 ? 3 : largest
  const units = WORDS[language].units
  return parts.slice(first).map((part, index) => ({ value: index === 0 ? String(part) : String(part).padStart(2, '0'), unit: units[first + index]! }))
}

/** "9 j 04 h 11 min 56 s" */
export function formatTimeLeft(ms: number, language: StoreLanguage): string {
  return timeLeftParts(ms, language)
    .map(({ value, unit }) => `${value} ${unit}`)
    .join(' ')
}
