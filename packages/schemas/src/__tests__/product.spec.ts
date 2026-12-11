import { describe, expect, it } from 'vitest'
import {
  createProductSchema,
  formatPrice,
  LIMITS,
  MAX_PHOTOS_PER_COLOUR,
  parsePrice,
  parseStock,
  productContentSchema,
  SIZES,
  stockChangeSchema,
  stockState,
  updateProductSchema,
  type ProductContent,
} from '../index'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const NOIR = uuid(1)
const BLANC = uuid(2)
const PHOTO = uuid(100)

function draft(overrides: Partial<ProductContent> = {}): ProductContent {
  return {
    name: 'Test',
    priceMillimes: null,
    audience: 'unisex',
    status: 'draft',
    line: null,
    lineSource: '',
    summary: '',
    description: '',
    fit: '',
    care: '',
    sizes: ['s', 'm', 'l', 'xl'],
    colours: [],
    ...overrides,
  }
}

function live(overrides: Partial<ProductContent> = {}): ProductContent {
  return draft({
    status: 'live',
    priceMillimes: 89000,
    summary: 'Un hoodie.',
    colours: [{ colourId: NOIR, photoIds: [PHOTO] }],
    ...overrides,
  })
}

const pathsOf = (value: ProductContent) =>
  (productContentSchema.safeParse(value).error?.issues ?? []).map((issue) => issue.path.join('.')).sort()
const messagesOf = (value: ProductContent) =>
  (productContentSchema.safeParse(value).error?.issues ?? []).map((issue) => issue.message)

describe('parsePrice', () => {
  it.each([
    ['89', 89000],
    ['89,5', 89500],
    ['89.5', 89500],
    ['89,500', 89500],
    [' 89 ', 89000],
    ['1 200', 1200000],
    ['1 200', 1200000],
    ['1 200,5', 1200500],
    ['89 TND', 89000],
    ['89tnd', 89000],
    ['0,001', 1],
    ['99999', 99999000],
  ])('reads %j', (text, millimes) => {
    expect(parsePrice(text)).toBe(millimes)
  })

  it.each(['', '0', '0,000', '-1', 'abc', '89,5000', '1,2,3', '100000', '89,', ',5', '1e3', 'TND'])('refuses %j', (text) => {
    expect(parsePrice(text)).toBeNull()
  })
})

describe('formatPrice', () => {
  it.each([
    [89000, '89 TND'],
    [89500, '89,500 TND'],
    [89005, '89,005 TND'],
    [1200000, '1 200 TND'],
    [99999000, '99 999 TND'],
  ])('writes %i as the store shows it', (millimes, text) => {
    expect(formatPrice(millimes)).toBe(text)
  })

  it('writes a price that can be read back', () => {
    expect(parsePrice(formatPrice(1234567))).toBe(1234567)
  })
  it.each([
    [89_000, 'fr', '89 TND'],
    [89_500, 'fr', '89,500 TND'],
    [1_200_500, 'fr', '1 200,500 TND'],
    [89_000, 'en', '89 TND'],
    [89_500, 'en', '89.500 TND'],
    [1_200_500, 'en', '1,200.500 TND'],
  ] as const)('writes %i millimes in %s as %s', (millimes, language, text) => {
    expect(formatPrice(millimes, language)).toBe(text)
  })
})

describe('stock numbers', () => {
  it.each([
    [' 7', 7],
    ['07', 7],
    ['0', 0],
    ['9999', 9999],
  ])('reads %j', (text, value) => {
    expect(parseStock(text)).toBe(value)
  })

  it.each(['', ' ', '-1', '1.5', '1,5', '1e3', '10000', 'x'])('refuses %j', (text) => {
    expect(parseStock(text)).toBeNull()
  })

  it('warns at 3 pieces or fewer', () => {
    expect([0, 1, 3, 4].map(stockState)).toEqual(['out', 'low', 'low', 'ok'])
  })
})

describe('productContentSchema', () => {
  it('needs only a name for a draft', () => {
    expect(productContentSchema.safeParse(draft()).success).toBe(true)
    expect(productContentSchema.safeParse(draft({ sizes: [] })).success).toBe(true)
    expect(messagesOf(draft({ name: '   ' }))).toEqual(['Indique un nom.'])
  })

  it('accepts a complete online hoodie', () => {
    expect(pathsOf(live())).toEqual([])
  })

  it('says everything an online hoodie is missing', () => {
    expect(pathsOf(draft({ status: 'live', sizes: [] }))).toEqual(['colours', 'priceMillimes', 'sizes', 'summary'])
    expect(messagesOf(draft({ status: 'live', sizes: [] })).sort()).toEqual([
      'Ajoute au moins une couleur.',
      'Choisis au moins une taille.',
      'Indique un prix, par exemple 89 ou 89,500.',
      'Écris une ou deux phrases.',
    ])
  })

  it('says the missing pieces together with a missing name', () => {
    expect(pathsOf(draft({ name: '', status: 'live' }))).toEqual(['colours', 'name', 'priceMillimes', 'summary'])
  })

  it('wants a photo in every colour before going online', () => {
    const colours = [
      { colourId: NOIR, photoIds: [PHOTO] },
      { colourId: BLANC, photoIds: [] },
    ]
    expect(pathsOf(live({ colours }))).toEqual(['colours.1.photoIds'])
    expect(pathsOf(draft({ colours }))).toEqual([])
  })

  it('refuses an empty line, even in a draft', () => {
    expect(messagesOf(draft({ line: '  ' }))).toEqual(["Écris la phrase, ou désactive l'option."])
    expect(pathsOf(draft({ line: null }))).toEqual([])
  })

  it('removes the spaces around texts', () => {
    const parsed = productContentSchema.parse(draft({ name: '  Été ', line: ' Ma phrase ', summary: ' Court. ' }))
    expect([parsed.name, parsed.line, parsed.summary]).toEqual(['Été', 'Ma phrase', 'Court.'])
  })

  it.each(['name', 'line', 'lineSource', 'summary', 'description', 'fit', 'care'] as const)('limits the length of %s', (field) => {
    expect(pathsOf(draft({ [field]: 'a'.repeat(LIMITS[field]) }))).toEqual([])
    expect(pathsOf(draft({ [field]: 'a'.repeat(LIMITS[field] + 1) }))).toEqual([field])
  })

  it('refuses a price that is not a whole number of millimes above 0', () => {
    for (const priceMillimes of [0, -1, 1.5]) expect(pathsOf(draft({ priceMillimes }))).toEqual(['priceMillimes'])
  })

  it('keeps the sizes in order and refuses the same one twice', () => {
    expect(productContentSchema.parse(draft({ sizes: ['xl', 's'] })).sizes).toEqual(['s', 'xl'])
    expect(pathsOf(draft({ sizes: ['s', 's'] }))).toEqual(['sizes'])
    expect(SIZES).toEqual(['xs', 's', 'm', 'l', 'xl', 'xxl'])
  })

  it('refuses the same colour or the same photo twice, and too many photos', () => {
    const photoIds = Array.from({ length: MAX_PHOTOS_PER_COLOUR + 1 }, (_, i) => uuid(200 + i))
    expect(pathsOf(draft({ colours: [{ colourId: NOIR, photoIds: [] }, { colourId: NOIR, photoIds: [] }] }))).toEqual(['colours'])
    expect(pathsOf(draft({ colours: [{ colourId: NOIR, photoIds: [PHOTO] }, { colourId: BLANC, photoIds: [PHOTO] }] }))).toEqual(['colours'])
    expect(pathsOf(draft({ colours: [{ colourId: NOIR, photoIds }] }))).toEqual(['colours.0.photoIds'])
  })
})

describe('saving', () => {
  it('describes a stock change', () => {
    const change = { colourId: NOIR, size: 'm', was: 8, now: 20 }
    expect(stockChangeSchema.safeParse(change).success).toBe(true)
    expect(stockChangeSchema.safeParse({ ...change, was: null }).success).toBe(true)
    expect(stockChangeSchema.safeParse({ ...change, now: null }).success).toBe(true)
    expect(stockChangeSchema.safeParse({ ...change, was: null, now: null }).success).toBe(false)
    expect(stockChangeSchema.safeParse({ ...change, now: 10000 }).success).toBe(false)
    expect(stockChangeSchema.safeParse({ ...change, now: -1 }).success).toBe(false)
  })

  it('refuses two changes of the same number', () => {
    const change = { colourId: NOIR, size: 'm' as const, was: 8, now: 20 }
    const body = { ...draft(), id: uuid(1), saveId: uuid(2), stock: [change, { ...change, now: 5 }] }
    expect(createProductSchema.safeParse(body).success).toBe(false)
    expect(createProductSchema.safeParse({ ...body, stock: [change] }).success).toBe(true)
  })

  it('wants an id to create and a version to update', () => {
    const body = { ...draft(), saveId: uuid(2), stock: [] }
    expect(createProductSchema.safeParse(body).success).toBe(false)
    expect(createProductSchema.safeParse({ ...body, id: uuid(1) }).success).toBe(true)
    expect(updateProductSchema.safeParse(body).success).toBe(false)
    expect(updateProductSchema.safeParse({ ...body, version: 1 }).success).toBe(true)
  })

  it('checks what an online hoodie needs when saving too', () => {
    const body = { ...live({ summary: '' }), id: uuid(1), saveId: uuid(2), stock: [] }
    expect(createProductSchema.safeParse(body).error!.issues.map((issue) => issue.path.join('.'))).toEqual(['summary'])
  })
})
