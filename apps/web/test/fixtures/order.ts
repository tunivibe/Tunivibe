import type { StoreDelivery, StoreOrderPlaced } from '@tunivibe/schemas'
import { photo } from './home'

/** Every governorate in one area at 8 TND, 2 to 4 days; free from the amount given. */
export const delivery = (fields: Partial<StoreDelivery> = {}): StoreDelivery => ({
  freeFromMillimes: null,
  governorates: {
    tunis: { area: 'Toute la Tunisie', daysFrom: 2, daysTo: 4, priceMillimes: 8_000 },
    ariana: { area: 'Toute la Tunisie', daysFrom: 2, daysTo: 4, priceMillimes: 8_000 },
  },
  ...fields,
})

/** The order just placed, as the API answers it. */
export const placed = (fields: Partial<StoreOrderPlaced> = {}): StoreOrderPlaced => ({
  number: 'TV-1001',
  firstName: 'Ali',
  email: 'ali@exemple.tn',
  lines: [{ name: 'Hoodie Nuit', line: 'Ma phrase à moi', colourNameFr: 'Noir', colourNameEn: 'Black', size: 'm', quantity: 1, priceMillimes: 99_000, photo: photo('nuit') }],
  subtotalMillimes: 99_000,
  deliveryMillimes: 8_000,
  totalMillimes: 107_000,
  delivery: { area: 'Toute la Tunisie', daysFrom: 2, daysTo: 4 },
  address: { firstName: 'Ali', lastName: 'Ben Salah', address: '12 rue de Marseille', city: 'Tunis', governorate: 'tunis', postalCode: '1000' },
  contactEmail: 'contact@tuni-vibe.com',
  ...fields,
})
