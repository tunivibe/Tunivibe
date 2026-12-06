import {
  formatPrice,
  parsePrice,
  parseStock,
  productContentSchema,
  SIZES,
  type Audience,
  type ColourRef,
  type CreateProductInput,
  type PhotoDto,
  type ProductContent,
  type ProductDetail,
  type ProductStatus,
  type SaveConflict,
  type Size,
  type StockChange,
  type UpdateProductInput,
} from '@tunivibe/schemas'
import { sizeLabel } from './hoodies'

/**
 * What the page to add and edit a hoodie remembers (features/hoodies.md): the
 * fields as they are typed, compared with `base`, the hoodie as the API last
 * gave it (null for a new one). Plain functions, so every rule is tested without
 * the page.
 */
export interface FormColour {
  colour: ColourRef
  photos: PhotoDto[]
  /** The numbers as typed, for every size, so a size switched off and on keeps its own */
  stock: Record<Size, string>
}

export interface HoodieForm {
  id: string
  name: string
  price: string
  audience: Audience
  status: ProductStatus
  hasLine: boolean
  line: string
  lineSource: string
  summary: string
  description: string
  fit: string
  care: string
  sizes: Size[]
  colours: FormColour[]
  /** Colours removed since the last save, kept so that adding one back undoes it */
  removed: FormColour[]
}

type StockConflict = Extract<SaveConflict, { reason: 'stock' }>['current']

const PRICE_MESSAGE = 'Indique un prix, par exemple 89 ou 89,500.'
const STOCK_MESSAGE = 'Indique un nombre, 0 si la taille est épuisée.'
const TOO_MANY_MESSAGE = 'Au plus 9 999 pièces par taille.'
export const stockKey = (colourId: string, size: Size): string => `stock.${colourId}.${size}`
export const photosKey = (colourId: string): string => `photos.${colourId}`

/** A random UUID. `crypto.randomUUID` only exists on HTTPS and localhost; this works on a phone over Wi-Fi too. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

const numbersOf = (stock: Partial<Record<Size, number>>): Record<Size, string> =>
  Object.fromEntries(SIZES.map((size) => [size, String(stock[size] ?? 0)])) as Record<Size, string>

export function newForm(id: string): HoodieForm {
  return {
    id, name: '', price: '', audience: 'unisex', status: 'draft', hasLine: false, line: '', lineSource: '',
    summary: '', description: '', fit: '', care: '', sizes: ['s', 'm', 'l', 'xl'], colours: [], removed: [],
  }
}

export function formOf(detail: ProductDetail): HoodieForm {
  const { id, name, audience, status, lineSource, summary, description, fit, care } = detail
  return {
    id, name, audience, status, lineSource, summary, description, fit, care,
    price: detail.priceMillimes === null ? '' : formatPrice(detail.priceMillimes).replace(' TND', ''),
    hasLine: detail.line !== null,
    line: detail.line ?? '',
    sizes: [...detail.sizes],
    colours: detail.colours.map((entry) => ({ colour: entry.colour, photos: [...entry.photos], stock: numbersOf(entry.stock) })),
    removed: [],
  }
}

/** Everything but the stock, as the API wants it. A price that can't be read counts as none: `errorsOf` says so. */
function contentOf(form: HoodieForm): ProductContent {
  return {
    name: form.name.trim(),
    priceMillimes: parsePrice(form.price),
    audience: form.audience,
    status: form.status,
    line: form.hasLine ? form.line.trim() : null,
    lineSource: form.hasLine ? form.lineSource.trim() : '',
    summary: form.summary.trim(),
    description: form.description.trim(),
    fit: form.fit.trim(),
    care: form.care.trim(),
    sizes: [...form.sizes],
    colours: form.colours.map((entry) => ({ colourId: entry.colour.id, photoIds: entry.photos.map((photo) => photo.id) })),
  }
}

/** Whether anything would be lost by leaving the page. */
export function isChanged(form: HoodieForm, base: ProductDetail | null): boolean {
  const meaning = (one: HoodieForm) =>
    JSON.stringify([
      contentOf(one),
      parsePrice(one.price) ?? one.price.trim(),
      one.colours.map((entry) => one.sizes.map((size) => parseStock(entry.stock[size]) ?? entry.stock[size])),
    ])
  return meaning(form) !== meaning(base ? formOf(base) : newForm(form.id))
}

const inOrder = (sizes: readonly Size[]): Size[] => SIZES.filter((size) => sizes.includes(size))

export function toggleSize(form: HoodieForm, size: Size): void {
  form.sizes = form.sizes.includes(size) ? form.sizes.filter((one) => one !== size) : inOrder([...form.sizes, size])
}

/** Adds a colour; one removed since the last save comes back with its photos and numbers. */
export function addColour(form: HoodieForm, colour: ColourRef): void {
  if (form.colours.some((entry) => entry.colour.id === colour.id)) return
  const removed = form.removed.find((entry) => entry.colour.id === colour.id)
  form.removed = form.removed.filter((entry) => entry !== removed)
  form.colours.push(removed ? { ...removed, colour } : { colour, photos: [], stock: numbersOf({}) })
}

export function removeColour(form: HoodieForm, colourId: string): void {
  form.removed.push(...form.colours.filter((entry) => entry.colour.id === colourId))
  form.colours = form.colours.filter((entry) => entry.colour.id !== colourId)
}

function move<T>(list: T[], from: number, to: number): void {
  if (from < 0 || from >= list.length) return
  list.splice(Math.max(0, Math.min(to, list.length - 1)), 0, ...list.splice(from, 1))
}

export const moveColour = (form: HoodieForm, from: number, to: number): void => move(form.colours, from, to)

export function movePhoto(form: HoodieForm, colourId: string, from: number, to: number): void {
  const entry = form.colours.find((one) => one.colour.id === colourId)
  if (entry) move(entry.photos, from, to)
}

/** The pieces a size (in every colour) or a colour (in every size) still has. */
export function stockLeft(form: HoodieForm, of: { size: Size } | { colourId: string }): number {
  const colours = 'colourId' in of ? form.colours.filter((entry) => entry.colour.id === of.colourId) : form.colours
  const sizes = 'size' in of ? [of.size] : form.sizes
  return colours.flatMap((entry) => sizes.map((size) => parseStock(entry.stock[size]) ?? 0)).reduce((sum, pieces) => sum + pieces, 0)
}

/** Only the numbers that changed, with what they were: a sale in another size is never touched. */
export function stockChanges(form: HoodieForm, base: ProductDetail | null): StockChange[] {
  const before = new Map((base?.colours ?? []).map((entry) => [entry.colour.id, entry.stock]))
  const after = new Map(form.colours.map((entry) => [entry.colour.id, entry.stock]))
  return [...new Set([...before.keys(), ...after.keys()])].flatMap((colourId) =>
    SIZES.flatMap((size) => {
      const was = before.get(colourId)?.[size] ?? null
      const typed = form.sizes.includes(size) ? after.get(colourId)?.[size] : undefined
      const now = typed === undefined ? null : parseStock(typed)
      return was === now ? [] : [{ colourId, size, was, now }]
    }),
  )
}

export function bodyOf(form: HoodieForm, base: null, saveId: string): CreateProductInput
export function bodyOf(form: HoodieForm, base: ProductDetail, saveId: string): UpdateProductInput
export function bodyOf(form: HoodieForm, base: ProductDetail | null, saveId: string): CreateProductInput | UpdateProductInput
export function bodyOf(form: HoodieForm, base: ProductDetail | null, saveId: string): CreateProductInput | UpdateProductInput {
  const body = { ...contentOf(form), saveId, stock: stockChanges(form, base) }
  return base ? { ...body, version: base.version } : { ...body, id: form.id }
}

/** What has to be corrected before saving: the field's name → its message. */
export function errorsOf(form: HoodieForm): Record<string, string> {
  const errors: Record<string, string> = {}
  const add = (key: string, message: string) => {
    errors[key] ??= message
  }
  if (form.price.trim() && parsePrice(form.price) === null) add('price', PRICE_MESSAGE)

  for (const issue of productContentSchema.safeParse(contentOf(form)).error?.issues ?? []) {
    const [field, index] = issue.path
    const entry = field === 'colours' && typeof index === 'number' ? form.colours[index] : undefined
    if (entry) add(photosKey(entry.colour.id), entry.photos.length ? issue.message : `Ajoute au moins une photo en ${entry.colour.nameFr}.`)
    else add(field === 'priceMillimes' ? 'price' : String(field), issue.message)
  }

  for (const entry of form.colours) {
    for (const size of form.sizes) {
      const typed = entry.stock[size].trim()
      if (parseStock(typed) === null) add(stockKey(entry.colour.id, size), /^\d+$/.test(typed) ? TOO_MANY_MESSAGE : STOCK_MESSAGE)
    }
  }
  return errors
}

/** Whether saving would change nothing but stock numbers: then the hoodie keeps its version. */
export const isStockOnly = (form: HoodieForm, base: ProductDetail): boolean =>
  JSON.stringify(contentOf(form)) === JSON.stringify(contentOf(formOf(base)))

/**
 * The page after a save was accepted: the hoodie as saved, plus whatever was typed
 * since it was sent. A number that wasn't touched takes its current value, so a
 * sale made meanwhile is never undone by the next save. A number that was retyped
 * (or removed) is compared with what the page showed, not with a value nobody has
 * seen, so the API still notices if it moved.
 */
export function afterSave(form: HoodieForm, sent: HoodieForm, detail: ProductDetail): { form: HoodieForm; base: ProductDetail } {
  const saved = formOf(detail)
  if (JSON.stringify(form) === JSON.stringify(sent)) return { form: saved, base: detail }

  const typed = (one: HoodieForm, colourId: string, size: Size) =>
    one.sizes.includes(size) ? one.colours.find((entry) => entry.colour.id === colourId)?.stock[size] : undefined
  const isUntouched = (colourId: string, size: Size) => typed(form, colourId, size) === typed(sent, colourId, size)

  const colours = form.colours.map((entry) => {
    const current = saved.colours.find((one) => one.colour.id === entry.colour.id)
    if (!current) return entry
    const number = (size: Size) => (isUntouched(entry.colour.id, size) ? current : entry).stock[size]
    return { ...entry, stock: Object.fromEntries(SIZES.map((size) => [size, number(size)])) as Record<Size, string> }
  })
  const seen = detail.colours.map((entry) => {
    const pieces = (size: Size, current: number) =>
      isUntouched(entry.colour.id, size) ? current : (parseStock(typed(sent, entry.colour.id, size) ?? '') ?? current)
    const stock = Object.fromEntries(Object.entries(entry.stock).map(([size, current]) => [size, pieces(size as Size, current)]))
    return { ...entry, stock }
  })
  // The photos of a colour whose removal was saved are gone for good
  const removed = form.removed.filter((entry) => !sent.removed.some((one) => one.colour.id === entry.colour.id))
  return { form: { ...form, colours, removed }, base: { ...detail, colours: seen } }
}

/**
 * After a save refused because numbers moved: starts again from the current ones
 * and explains each, without losing anything typed. A colour or size that was
 * being removed comes back.
 */
export function applyStockConflict(
  form: HoodieForm,
  base: ProductDetail | null,
  current: StockConflict,
): { base: ProductDetail | null; messages: Record<string, string> } {
  const messages: Record<string, string> = {}
  const stocks = new Map((base?.colours ?? []).map((entry) => [entry.colour.id, { ...entry.stock }]))

  for (const { colourId, size, stock } of current) {
    const numbers = stocks.get(colourId)
    if (numbers && stock === null) delete numbers[size]
    else if (numbers && stock !== null) numbers[size] = stock

    const removed = form.removed.find((entry) => entry.colour.id === colourId)
    const wasRemoved = removed !== undefined || !form.sizes.includes(size)
    if (removed) addColour(form, removed.colour)
    if (!form.sizes.includes(size)) toggleSize(form, size)
    const entry = form.colours.find((one) => one.colour.id === colourId)
    if (!entry) continue
    if (wasRemoved) entry.stock[size] = String(stock ?? 0)
    const left = stock === null ? "cette taille n'existait plus" : `il en reste ${stock}`
    messages[stockKey(colourId, size)] =
      `Le stock a changé : ${left} en ${entry.colour.nameFr}, ${sizeLabel(size)}. Vérifie ton nombre, puis enregistre à nouveau.`
  }

  const next = base && { ...base, colours: base.colours.map((entry) => ({ ...entry, stock: stocks.get(entry.colour.id) ?? entry.stock })) }
  return { base: next, messages }
}
