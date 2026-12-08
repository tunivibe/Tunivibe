import type { ColourRef, PhotoDto, ProductDetail, Size } from '@tunivibe/schemas'
import { createProductSchema, updateProductSchema } from '@tunivibe/schemas'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addColour,
  afterSave,
  applyStockConflict,
  bodyOf,
  errorsOf,
  formOf,
  isChanged,
  moveColour,
  movePhoto,
  newForm,
  newId,
  removeColour,
  stockChanges,
  stockLeft,
  toggleSize,
  type HoodieForm,
} from '../hoodieForm'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const noir: ColourRef = { id: uuid(1), nameFr: 'Noir', nameEn: 'Black', hex: '#0B0B0B' }
const blanc: ColourRef = { id: uuid(2), nameFr: 'Blanc', nameEn: 'White', hex: '#FFFFFF' }
const gris: ColourRef = { id: uuid(3), nameFr: 'Gris', nameEn: 'Grey', hex: '#8A8A8E' }
const NOIR = noir.id
const BLANC = blanc.id
const photo = (n: number): PhotoDto => ({ id: uuid(100 + n), width: 1200, height: 1600, urls: { small: `s${n}`, medium: `m${n}`, large: `l${n}` } })

const detail = (overrides: Partial<ProductDetail> = {}): ProductDetail => ({
  id: uuid(9), name: 'Nuit', slug: 'nuit', priceMillimes: 89500, audience: 'men', status: 'live', line: 'Ma phrase', lineSource: 'La rue',
  summary: 'Court.', description: 'Coton.', fit: '', care: '', sizes: ['s', 'm'], version: 4, recentSaveIds: [], firstLiveAt: '2026-12-06T10:00:00.000Z', drop: null,
  colours: [
    { colour: noir, photos: [photo(1), photo(2)], stock: { s: 7, m: 8 } },
    { colour: blanc, photos: [photo(3)], stock: { s: 0, m: 9 } },
  ],
  ...overrides,
})

const numbers = (form: HoodieForm, colourId: string) => form.colours.find((entry) => entry.colour.id === colourId)!.stock
const change = (colourId: string, size: Size, was: number | null, now: number | null) => ({ colourId, size, was, now })

describe('hoodieForm', () => {
  let base: ProductDetail
  let form: HoodieForm

  beforeEach(() => {
    base = detail()
    form = formOf(base)
  })

  it('makes ids that the API accepts, different each time', () => {
    const ids = Array.from({ length: 50 }, newId)
    expect(new Set(ids).size).toBe(50)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('starts a new hoodie as a draft for everyone, in S to XL, without a line', () => {
    const fresh = newForm(uuid(9))
    expect(fresh).toMatchObject({ name: '', price: '', audience: 'unisex', status: 'draft', hasLine: false, sizes: ['s', 'm', 'l', 'xl'], colours: [] })
    expect(isChanged(fresh, null)).toBe(false)
    fresh.name = 'Nuit'
    expect(isChanged(fresh, null)).toBe(true)
    const body = bodyOf(fresh, null, uuid(50))
    expect(createProductSchema.safeParse(body).success).toBe(true)
    expect(body).toMatchObject({ id: uuid(9), saveId: uuid(50), name: 'Nuit', line: null, stock: [] })
  })

  it('shows what is stored, and an untouched form is not changed', () => {
    expect(form).toMatchObject({ name: 'Nuit', price: '89,500', hasLine: true, line: 'Ma phrase', lineSource: 'La rue' })
    expect(numbers(form, NOIR)).toMatchObject({ s: '7', m: '8' })
    expect(isChanged(form, base)).toBe(false)
    expect(stockChanges(form, base)).toEqual([])
    const body = bodyOf(form, base, uuid(50))
    expect(body).toMatchObject({ version: 4, priceMillimes: 89500, colours: [{ colourId: NOIR, photoIds: [photo(1).id, photo(2).id] }, { colourId: BLANC, photoIds: [photo(3).id] }] })
    expect(updateProductSchema.safeParse(body).success).toBe(true)
  })

  it('ignores differences that mean nothing', () => {
    form.name = ' Nuit '
    form.price = '89.5'
    numbers(form, NOIR).s = '07'
    expect(isChanged(form, base)).toBe(false)
    expect(stockChanges(form, base)).toEqual([])
  })

  describe('stock', () => {
    it('sends only the numbers that changed', () => {
      numbers(form, NOIR).m = '20'
      expect(stockChanges(form, base)).toEqual([change(NOIR, 'm', 8, 20)])
      expect(isChanged(form, base)).toBe(true)
    })

    it.each(['', ' ', '-1', '1,5', 'dix'])('never sends %j as another number', (typed) => {
      numbers(form, NOIR).m = typed
      expect(errorsOf(form)).toEqual({ [`stock.${NOIR}.m`]: 'Indique un nombre, 0 si la taille est épuisée.' })
      expect(isChanged(form, base)).toBe(true)
    })

    it('says the most that can be entered', () => {
      numbers(form, NOIR).m = '10000'
      expect(errorsOf(form)).toEqual({ [`stock.${NOIR}.m`]: 'Au plus 9 999 pièces par taille.' })
    })

    it('lists every number of a removed colour and of a size switched off', () => {
      removeColour(form, BLANC)
      toggleSize(form, 's')
      expect(stockChanges(form, base)).toEqual([change(NOIR, 's', 7, null), change(BLANC, 's', 0, null), change(BLANC, 'm', 9, null)])
    })

    it('gives new colours and sizes no "was"', () => {
      addColour(form, gris)
      toggleSize(form, 'xl')
      numbers(form, gris.id).m = '4'
      numbers(form, NOIR).xl = '2'
      expect(stockChanges(form, base)).toEqual([
        change(NOIR, 'xl', null, 2),
        change(BLANC, 'xl', null, 0),
        change(gris.id, 's', null, 0),
        change(gris.id, 'm', null, 4),
        change(gris.id, 'xl', null, 0),
      ])
    })

    it('counts the pieces left in a size or a colour, for the questions before removing them', () => {
      expect(stockLeft(form, { size: 'm' })).toBe(17)
      expect(stockLeft(form, { colourId: BLANC })).toBe(9)
      numbers(form, BLANC).m = 'x'
      expect(stockLeft(form, { colourId: BLANC })).toBe(0)
    })
  })

  describe('undoing', () => {
    it('brings a removed colour back with its photos and numbers', () => {
      numbers(form, BLANC).m = '15'
      removeColour(form, BLANC)
      expect(form.colours).toHaveLength(1)
      addColour(form, blanc)
      expect(form.colours[1]!.photos).toEqual([photo(3)])
      expect(numbers(form, BLANC)).toMatchObject({ s: '0', m: '15' })
      numbers(form, BLANC).m = '9'
      expect(isChanged(form, base)).toBe(false)
    })

    it('brings a size back with its numbers, in the order of the sizes', () => {
      numbers(form, NOIR).s = '12'
      toggleSize(form, 's')
      expect(form.sizes).toEqual(['m'])
      toggleSize(form, 's')
      expect(form.sizes).toEqual(['s', 'm'])
      expect(numbers(form, NOIR).s).toBe('12')
    })

    it('does not add the same colour twice', () => {
      addColour(form, noir)
      expect(form.colours).toHaveLength(2)
    })
  })

  it('moves photos and colours', () => {
    movePhoto(form, NOIR, 1, 0)
    expect(form.colours[0]!.photos).toEqual([photo(2), photo(1)])
    moveColour(form, 1, 0)
    expect(form.colours.map((entry) => entry.colour.nameFr)).toEqual(['Blanc', 'Noir'])
    expect(isChanged(form, base)).toBe(true)
    movePhoto(form, NOIR, 0, 9)
    moveColour(form, -1, 0)
    expect(form.colours.map((entry) => entry.photos.length)).toEqual([1, 2])
  })

  describe('messages', () => {
    it('finds nothing wrong in a complete hoodie', () => {
      expect(errorsOf(form)).toEqual({})
    })

    it('says everything an online hoodie is missing, next to each field', () => {
      const fresh = { ...newForm(uuid(9)), status: 'live' as const, sizes: [] }
      expect(errorsOf(fresh)).toEqual({
        name: 'Indique un nom.',
        price: 'Indique un prix, par exemple 89 ou 89,500.',
        summary: 'Écris une ou deux phrases.',
        sizes: 'Choisis au moins une taille.',
        colours: 'Ajoute au moins une couleur.',
      })
    })

    it('names the colour that has no photo', () => {
      form.colours[1]!.photos = []
      expect(errorsOf(form)).toEqual({ [`photos.${BLANC}`]: 'Ajoute au moins une photo en Blanc.' })
    })

    it('refuses a price that cannot be read, even in a draft, but not an empty one', () => {
      form.status = 'draft'
      form.price = 'cher'
      expect(errorsOf(form)).toEqual({ price: 'Indique un prix, par exemple 89 ou 89,500.' })
      form.price = ' '
      expect(errorsOf(form)).toEqual({})
    })

    it('wants the line when the switch is on', () => {
      form.line = ' '
      expect(errorsOf(form)).toEqual({ line: "Écris la phrase, ou désactive l'option." })
      form.hasLine = false
      expect(errorsOf(form)).toEqual({})
    })
  })

  it('sends no line when the switch is off, and keeps it in the page', () => {
    form.hasLine = false
    expect(bodyOf(form, base, uuid(50))).toMatchObject({ line: null, lineSource: '' })
    form.hasLine = true
    expect(isChanged(form, base)).toBe(false)
  })

  describe('after a save', () => {
    const sentNow = () => structuredClone(form)

    it('keeps what was typed since, and takes the numbers sold meanwhile', () => {
      form.name = 'Envoyé'
      const sent = sentNow()
      form.name = 'Tapé depuis'
      numbers(form, NOIR).m = '20'
      const saved = detail({ name: 'Envoyé', version: 5, colours: [{ colour: noir, photos: [photo(1), photo(2)], stock: { s: 6, m: 8 } }, { colour: blanc, photos: [photo(3)], stock: { s: 0, m: 9 } }] })
      const next = afterSave(form, sent, saved)
      expect([next.form.name, numbers(next.form, NOIR).s, numbers(next.form, NOIR).m]).toEqual(['Tapé depuis', '6', '20'])
      // The sale of an S stays: only the M typed since is sent
      expect(stockChanges(next.form, next.base)).toEqual([change(NOIR, 'm', 8, 20)])
      expect(next.base.version).toBe(5)
    })

    it('is simply the saved hoodie when nothing was typed since', () => {
      form.name = ' Envoyé '
      const saved = detail({ name: 'Envoyé', version: 5 })
      expect(afterSave(form, sentNow(), saved)).toEqual({ form: formOf(saved), base: saved })
    })

    it('never pretends to have seen a number that moved before it was retyped', () => {
      numbers(form, NOIR).m = '20'
      const sent = sentNow()
      // 5 of the 20 were sold before the page heard back; the team, who saw 20, types 25
      numbers(form, NOIR).m = '25'
      numbers(form, NOIR).s = '10'
      const saved = detail({ version: 4, colours: [{ colour: noir, photos: [photo(1), photo(2)], stock: { s: 6, m: 15 } }, { colour: blanc, photos: [photo(3)], stock: { s: 0, m: 9 } }] })
      const next = afterSave(form, sent, saved)
      expect(stockChanges(next.form, next.base)).toEqual([change(NOIR, 's', 7, 10), change(NOIR, 'm', 20, 25)])
    })

    it('nor when a colour or a size was removed since', () => {
      const sent = sentNow()
      removeColour(form, BLANC)
      const saved = detail({ version: 4, colours: [{ colour: noir, photos: [photo(1), photo(2)], stock: { s: 7, m: 8 } }, { colour: blanc, photos: [photo(3)], stock: { s: 0, m: 4 } }] })
      const next = afterSave(form, sent, saved)
      expect(stockChanges(next.form, next.base)).toEqual([change(BLANC, 's', 0, null), change(BLANC, 'm', 9, null)])
    })

    it('no longer brings back a colour whose removal was saved', () => {
      removeColour(form, BLANC)
      const sent = sentNow()
      form.name = 'Tapé depuis'
      const next = afterSave(form, sent, detail({ version: 5, colours: [{ colour: noir, photos: [photo(1), photo(2)], stock: { s: 7, m: 8 } }] }))
      addColour(next.form, blanc)
      expect(next.form.colours[1]!.photos).toEqual([])
      expect(numbers(next.form, BLANC).m).toBe('0')
    })
  })

  describe('a stock that moved', () => {
    it('explains it, keeps everything typed, and sends the new number it started from', () => {
      form.name = 'Un autre nom'
      numbers(form, NOIR).m = '20'
      const { base: next, messages } = applyStockConflict(form, base, [{ colourId: NOIR, size: 'm', stock: 7 }])
      expect(messages).toEqual({ [`stock.${NOIR}.m`]: 'Le stock a changé : il en reste 7 en Noir, M. Vérifie ton nombre, puis enregistre à nouveau.' })
      expect(stockChanges(form, next)).toEqual([change(NOIR, 'm', 7, 20)])
      expect(form.name).toBe('Un autre nom')
      expect(base.colours[0]!.stock.m).toBe(8)
    })

    it('brings back a removed colour with its current number', () => {
      removeColour(form, BLANC)
      const { base: next, messages } = applyStockConflict(form, base, [{ colourId: BLANC, size: 'm', stock: 30 }])
      expect(form.colours.map((entry) => entry.colour.id)).toEqual([NOIR, BLANC])
      expect(numbers(form, BLANC)).toMatchObject({ s: '0', m: '30' })
      expect(messages[`stock.${BLANC}.m`]).toContain('il en reste 30 en Blanc, M')
      expect(stockChanges(form, next)).toEqual([])
    })

    it('brings back a size switched off with its current number', () => {
      toggleSize(form, 'm')
      applyStockConflict(form, base, [{ colourId: NOIR, size: 'm', stock: 5 }])
      expect(form.sizes).toEqual(['s', 'm'])
      expect(numbers(form, NOIR).m).toBe('5')
    })

    it('accepts that a number no longer exists', () => {
      numbers(form, NOIR).m = '20'
      const { base: next } = applyStockConflict(form, base, [{ colourId: NOIR, size: 'm', stock: null }])
      expect(stockChanges(form, next)).toEqual([change(NOIR, 'm', null, 20)])
    })
  })
})
