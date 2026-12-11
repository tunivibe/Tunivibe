import type { PhotoDto, StoreHome, StoreHoodie } from '@tunivibe/schemas'

export const photo = (id: string): PhotoDto => ({
  id,
  width: 1200,
  height: 1600,
  urls: { small: `https://api.test/api/photos/${id}-480.webp`, medium: `https://api.test/api/photos/${id}-960.webp`, large: `https://api.test/api/photos/${id}-1600.webp` },
})

export const card = (name: string, fields: Partial<StoreHoodie> = {}): StoreHoodie => ({
  slug: name.toLowerCase().replace(/\W+/g, '-'),
  name,
  priceMillimes: 89_000,
  line: null,
  colours: [{ nameFr: 'Noir', nameEn: 'Black', hex: '#1C1C1E' }],
  photo: photo(`${name}-1`),
  second: null,
  soldOut: false,
  ...fields,
})

/** A home page with a drop out, its four hoodies, one line and both sides. */
export const homeWithDrop = (): StoreHome => ({
  now: '2026-12-09T12:48:04.000Z',
  shown: {
    name: 'Drop 001',
    introFr: 'Le premier drop.',
    introEn: 'The first drop.',
    hoodies: [
      card('Sweat Camel', {
        priceMillimes: 89_500,
        line: 'Ma phrase à moi',
        second: photo('Sweat Camel-2'),
        colours: [
          { nameFr: 'Noir', nameEn: 'Black', hex: '#1C1C1E' },
          { nameFr: 'Blanc', nameEn: 'White', hex: '#F4F1EA' },
        ],
      }),
      card('Sweat Blanc', { soldOut: true }),
      card('Sweat Vert'),
      card('Sweat Rose'),
    ],
  },
  latest: [],
  next: null,
  lines: [{ slug: 'sweat-camel', name: 'Sweat Camel', line: 'Ma phrase à moi', lineSource: 'La rue', photo: photo('Sweat Camel-1') }],
  sides: { men: photo('homme'), women: photo('femme') },
  near: null,
})

/** Nothing on sale. */
export const emptyHome = (): StoreHome => ({ now: '2026-12-09T12:48:04.000Z', shown: null, latest: [], next: null, lines: [], sides: { men: null, women: null }, near: null })
