import {
  DEFAULT_HOUR,
  dropContentSchema,
  tunisMoment,
  tunisParts,
  type CreateDropInput,
  type DropContent,
  type DropDetail,
  type DropListItem,
  type ProductListItem,
  type ShownStatus,
  type UpdateDropInput,
} from '@tunivibe/schemas'
import { capitalized, releaseIn, releaseWords } from './drops'

/** The state of the drop's page: plain functions, without Vue or the network (features/drops.md). */

export interface DropForm {
  id: string
  name: string
  introFr: string
  introEn: string
  /** The day and hour in Tunisia, as the browser's fields give them */
  day: string
  hour: string
  /** Something is typed that the browser can't read: its fields then say they are empty */
  unreadable: boolean
  announced: boolean
  /** In the order the store shows them */
  hoodies: ProductListItem[]
  /** The hoodies on sale that the person agreed to hide until the release */
  hides: string[]
}

/** How many of its hoodies the home page shows. */
const HOME_HOODIES = 4

const isOnline = (hoodie: ProductListItem) => hoodie.status !== 'draft'
const isOnSale = (hoodie: ProductListItem) => hoodie.status === 'live' || hoodie.status === 'soldOut'
const hasStock = (hoodie: ProductListItem) => hoodie.stock.some((entry) => entry.total > 0)
const inForm = (form: DropForm, id: string) => form.hoodies.some((hoodie) => hoodie.id === id)

export function newDropForm(id: string): DropForm {
  return { id, name: '', introFr: '', introEn: '', day: '', hour: '', unreadable: false, announced: false, hoodies: [], hides: [] }
}

function dateOf({ releaseAt }: DropDetail): Pick<DropForm, 'day' | 'hour' | 'unreadable'> {
  return { ...(releaseAt ? tunisParts(releaseAt) : { day: '', hour: '' }), unreadable: false }
}

export function dropFormOf(detail: DropDetail): DropForm {
  const { id, name, introFr, introEn, announced, hoodies } = detail
  return { id, name, introFr, introEn, ...dateOf(detail), announced, hoodies: [...hoodies], hides: [] }
}

// ——— The date

/** The moment chosen; null without a date, undefined when it isn't complete. */
function releaseOf({ day, hour, unreadable }: DropForm): string | null | undefined {
  if (unreadable) return undefined
  if (!day && !hour) return null
  return tunisMoment(day, hour) ?? undefined
}

/** The first day comes with an hour. While a day is being typed it is empty for a moment: the hour stays. */
export function chooseDay(form: DropForm, day: string, unreadable = false): void {
  form.day = day
  if (day) form.hour ||= DEFAULT_HOUR
  else if (!unreadable) form.hour = ''
}

function dateError(form: DropForm, base: DropDetail | null, now: Date): string | undefined {
  const release = releaseOf(form)
  if (release === undefined) {
    if (!form.unreadable && !form.hour) return "Choisis aussi l'heure."
    if (!form.unreadable && !form.day) return 'Choisis aussi le jour.'
    return 'Cette date est incomplète.'
  }
  const isNew = release !== null && release !== base?.releaseAt
  return isNew && new Date(release) <= now ? 'Choisis une date à venir.' : undefined
}

/** Its time has passed with nothing online, and the date is still the same: it comes out with the first hoodie online. */
export const isWaiting = (form: DropForm, base: DropDetail | null): boolean => base?.status === 'waiting' && releaseOf(form) === base.releaseAt

/** The date in words, under its fields. */
export function releaseSentence(form: DropForm, base: DropDetail | null, others: DropListItem[], now: Date): string {
  if (base?.outAt) return `Sorti ${releaseWords(base.outAt, now)}.`
  const release = releaseOf(form)
  if (release === undefined) return ''
  if (release === null) return 'Tu peux choisir la date plus tard.'
  const words = [capitalized(releaseWords(release, now)), releaseIn(release, now)].filter(Boolean).join(', ')
  const ends = form.hoodies.some(isOnline) ? endedBy(form.id, release, others) : null
  return ends ? `${words}. ${ends} se termine à ce moment.` : `${words}.`
}

// ——— The other drops

const online = (drop: DropListItem) => drop.hoodies - drop.drafts
const last = (drops: DropListItem[], momentOf: (drop: DropListItem) => string | null) =>
  [...drops].sort((a, b) => Date.parse(momentOf(b) ?? '') - Date.parse(momentOf(a) ?? ''))[0]?.name ?? null

const shownNow = (dropId: string, others: DropListItem[]) => others.find((drop) => drop.id !== dropId && drop.status === 'live')?.name ?? null

/** The drop the store will be showing just before this moment: one planned before it, or the one it shows now. */
function endedBy(dropId: string, release: string, others: DropListItem[]): string | null {
  const before = others.filter((drop) => drop.id !== dropId && drop.status === 'planned' && Date.parse(drop.releaseAt ?? '') < Date.parse(release) && online(drop) > 0)
  return last(before, (drop) => drop.releaseAt) ?? shownNow(dropId, others)
}

/** The drop the store shows when this one has nothing online any more: the last one out that still has. */
export function shownWithout(dropId: string, others: DropListItem[]): string | null {
  return last(others.filter((drop) => drop.id !== dropId && drop.outAt !== null && online(drop) > 0), (drop) => drop.outAt)
}

// ——— Its hoodies

export function addHoodies(form: DropForm, hoodies: ProductListItem[], hides: string[] = []): void {
  form.hoodies.push(...hoodies.filter((hoodie) => !inForm(form, hoodie.id)))
  form.hides.push(...hides)
}

export function removeHoodie(form: DropForm, id: string): void {
  form.hoodies = form.hoodies.filter((hoodie) => hoodie.id !== id)
  form.hides = form.hides.filter((one) => one !== id)
}

export function moveHoodie(form: DropForm, from: number, to: number): void {
  form.hoodies.splice(to, 0, ...form.hoodies.splice(from, 1))
}

/** The ids of the hoodies that the home page shows. */
export const onHome = (form: DropForm): string[] => form.hoodies.filter(isOnline).slice(0, HOME_HOODIES).map((hoodie) => hoodie.id)

/** What its row says. Before the release, a hoodie without stock is ready but would come out sold out. */
export function rowStatus(hoodie: ProductListItem, isOut: boolean): ShownStatus | 'noStock' {
  if (!isOnline(hoodie)) return 'draft'
  if (isOut) return hasStock(hoodie) ? 'live' : 'soldOut'
  return hasStock(hoodie) ? 'ready' : 'noStock'
}

/** What the release would miss. Nothing without a date, nor once the drop is out. */
export function warningsOf(form: DropForm, base: DropDetail | null): string[] {
  if (base?.outAt || releaseOf(form) === null) return []
  const ready = form.hoodies.filter(isOnline)
  if (ready.length === 0) {
    return [
      isWaiting(form, base)
        ? "L'heure est passée, mais aucun hoodie n'est en ligne. Mets-en un en ligne, ou choisis une autre date."
        : "Aucun hoodie n'est en ligne : le drop ne sortira pas.",
    ]
  }
  const drafts = form.hoodies.length - ready.length
  const empty = ready.filter((hoodie) => !hasStock(hoodie)).length
  return [
    drafts === 1 && '1 hoodie est encore en brouillon : il ne sortira pas avec le drop.',
    drafts > 1 && `${drafts} hoodies sont encore en brouillon : ils ne sortiront pas avec le drop.`,
    empty === 1 && "1 hoodie n'a pas de stock : il sortira épuisé.",
    empty > 1 && `${empty} hoodies n'ont pas de stock : ils sortiront épuisés.`,
  ].filter((warning) => warning !== false)
}

// ——— Asking first

export interface AddQuestion {
  title: string
  text?: string
  confirm: string
  /** The hoodies this would hide */
  hides: string[]
}

/** Hoodies on sale that would disappear from the store until the release. */
export function questionToHide(hoodies: ProductListItem[]): AddQuestion {
  const isOne = hoodies.length === 1
  return {
    title: isOne ? `${hoodies[0]!.name} est en vente.` : `${hoodies.length} hoodies sont en vente.`,
    text: isOne ? "Il sera caché jusqu'à la sortie du drop." : "Ils seront cachés jusqu'à la sortie du drop.",
    confirm: 'Ajouter quand même',
    hides: hoodies.map((hoodie) => hoodie.id),
  }
}

/** What to ask before adding these, if anything. */
export function questionToAdd(form: DropForm, base: DropDetail | null, hoodies: ProductListItem[], others: DropListItem[]): AddQuestion | null {
  if (base?.outAt) return null
  if (isWaiting(form, base)) {
    if (!hoodies.some(isOnline) || form.hoodies.some(isOnline)) return null
    const name = form.name.trim() || base!.name
    const ends = shownNow(form.id, others)
    return { title: `${name} sortira dès l'enregistrement${ends ? `, et ${ends} se terminera` : ''}.`, confirm: 'Sortir maintenant', hides: [] }
  }
  const sold = hoodies.filter(isOnSale)
  return sold.length > 0 ? questionToHide(sold) : null
}

/** What to ask before removing this one, if anything. One that was only just added isn't in the drop yet. */
export function questionToRemove(form: DropForm, base: DropDetail | null, hoodie: ProductListItem, others: DropListItem[]): { title: string; text: string } | null {
  if (!base?.hoodies.some((one) => one.id === hoodie.id) || !isOnline(hoodie)) return null
  const title = `Retirer ${hoodie.name} ?`
  if (!base.outAt) return { title, text: 'Il repassera en brouillon, pour ne pas être en vente tout de suite.' }
  const isLast = !form.hoodies.some((one) => one.id !== hoodie.id && isOnline(one))
  if (base.status !== 'live' || !isLast) return null
  const next = shownWithout(form.id, others)
  return { title, text: `C'est le dernier hoodie en ligne de ${base.name}. ${next ? `La boutique montrera de nouveau ${next}.` : 'La boutique ne montrera plus de drop.'}` }
}

// ——— Saving

function contentOf(form: DropForm): DropContent {
  return {
    name: form.name.trim(),
    introFr: form.introFr.trim(),
    introEn: form.introEn.trim(),
    releaseAt: releaseOf(form) ?? null,
    announced: form.announced,
    productIds: form.hoodies.map((hoodie) => hoodie.id),
  }
}

export function isDropChanged(form: DropForm, base: DropDetail | null): boolean {
  if (releaseOf(form) === undefined) return true
  return JSON.stringify(contentOf(form)) !== JSON.stringify(contentOf(base ? dropFormOf(base) : newDropForm(form.id)))
}

/** The message of each field that can't be saved as it is. */
export function dropErrorsOf(form: DropForm, base: DropDetail | null, now: Date): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const { path, message } of dropContentSchema.safeParse(contentOf(form)).error?.issues ?? []) errors[String(path[0])] ??= message
  const date = dateError(form, base, now)
  if (date) {
    errors.releaseAt = date
    // One thing at a time: the date is there, it only needs to be completed
    delete errors.announced
  }
  return errors
}

export function dropBodyOf(form: DropForm, base: null, saveId: string): CreateDropInput
export function dropBodyOf(form: DropForm, base: DropDetail, saveId: string): UpdateDropInput
export function dropBodyOf(form: DropForm, base: DropDetail | null, saveId: string): CreateDropInput | UpdateDropInput {
  const body = { ...contentOf(form), saveId, hides: form.hides.filter((id) => inForm(form, id)) }
  return base ? { ...body, version: base.version, out: base.outAt !== null } : { ...body, id: form.id }
}

/** The page's hoodies, as the API now shows them. */
const refreshed = (form: DropForm, { hoodies }: DropDetail) => form.hoodies.map((hoodie) => hoodies.find((one) => one.id === hoodie.id) ?? hoodie)

/** Goes on from the saved drop, with whatever was typed since it was sent. */
export function afterDropSave(form: DropForm, sent: DropForm, detail: DropDetail): { form: DropForm; base: DropDetail } {
  if (JSON.stringify(form) === JSON.stringify(sent)) return { form: dropFormOf(detail), base: detail }
  const hides = form.hides.filter((id) => !detail.hoodies.some((hoodie) => hoodie.id === id))
  return { form: { ...form, ...(detail.outAt ? dateOf(detail) : {}), hoodies: refreshed(form, detail), hides }, base: detail }
}

/** The drop came out while the page was open: everything typed stays, except what can't change any more. */
export function afterRelease(form: DropForm, found: DropDetail): DropForm {
  return { ...form, ...dateOf(found), announced: found.announced, hoodies: refreshed(form, found) }
}
