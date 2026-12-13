import { describe, expect, it } from 'vitest'
import {
  actionsOf,
  emailsOf,
  checkoutProblems,
  checkoutSchema,
  deliveryCost,
  formatPhone,
  GOVERNORATES,
  IN_PROGRESS,
  normalizePhone,
  ORDER_LIMITS,
  orderLabel,
  parseOrderLabel,
  type StoreDelivery,
} from '../index.js'

const form = {
  key: '00000000-0000-4000-8000-000000000001',
  locale: 'fr',
  email: ' Ali@Exemple.TN ',
  phone: '+216 22-345-678',
  firstName: ' Ali ',
  lastName: 'Ben Salah',
  address: '12 rue de Marseille, 2e étage',
  city: 'Tunis',
  governorate: 'tunis',
  postalCode: '',
  totalMillimes: 97_500,
}

describe('orders: phones, numbers and governorates', () => {
  it('reads a Tunisian phone number however it is typed', () => {
    expect(normalizePhone('22 345 678')).toBe('22345678')
    expect(normalizePhone('+216 22-345-678')).toBe('22345678')
    expect(normalizePhone('0021622345678')).toBe('22345678')
    expect(normalizePhone('22.345.678')).toBe('22345678')
    expect(normalizePhone('12345678')).toBeNull()
    expect(normalizePhone('2234567')).toBeNull()
    expect(normalizePhone('22 345 6789')).toBeNull()
    expect(normalizePhone('22a45678')).toBeNull()
  })

  it('shows a phone number in three groups', () => {
    expect(formatPhone('22345678')).toBe('22 345 678')
  })

  it('names an order TV and its number', () => {
    expect(orderLabel(1001)).toBe('TV-1001')
    expect(parseOrderLabel('TV-1001')).toBe(1001)
    expect(parseOrderLabel(' tv-1001 ')).toBe(1001)
    expect(parseOrderLabel('1001')).toBe(1001)
    expect(parseOrderLabel('TV-')).toBeNull()
    expect(parseOrderLabel('TV-10x')).toBeNull()
    expect(parseOrderLabel('0')).toBeNull()
  })

  it('knows the 24 governorates, in French and English', () => {
    expect(GOVERNORATES).toHaveLength(24)
    expect(new Set(GOVERNORATES.map((one) => one.key)).size).toBe(24)
    expect(GOVERNORATES[0]).toEqual({ key: 'tunis', nameFr: 'Tunis', nameEn: 'Tunis' })
    expect(GOVERNORATES.find((one) => one.key === 'kef')).toEqual({ key: 'kef', nameFr: 'Le Kef', nameEn: 'Kef' })
    expect(GOVERNORATES.find((one) => one.key === 'gabes')).toEqual({ key: 'gabes', nameFr: 'Gabès', nameEn: 'Gabes' })
  })

  it('has its limits', () => {
    expect(ORDER_LIMITS).toEqual({ triesPer10Minutes: 30, pageSize: 50, slipsAtOnce: 50, noteLength: 1000, minReturnDays: 10 })
    expect(IN_PROGRESS).toEqual(['toConfirm', 'beingPrepared', 'onItsWay'])
  })

  it('allows the moves of each status', () => {
    expect(actionsOf('toConfirm')).toEqual(['confirm', 'no-answer', 'cancel', 'correct'])
    expect(actionsOf('beingPrepared')).toEqual(['ship', 'cancel', 'correct'])
    expect(actionsOf('onItsWay')).toEqual(['deliver', 'return', 'correct-tracking'])
    expect(actionsOf('delivered')).toEqual([])
    expect(actionsOf('returned')).toEqual([])
    expect(actionsOf('cancelled')).toEqual([])
  })
})

describe('orders: the checkout', () => {
  it('reads a whole form, trimmed, the phone as its digits', () => {
    expect(checkoutSchema.parse(form)).toEqual({
      ...form,
      email: 'ali@exemple.tn',
      phone: '22345678',
      firstName: 'Ali',
      postalCode: undefined,
    })
    expect(checkoutSchema.parse({ ...form, postalCode: '1000' }).postalCode).toBe('1000')
  })

  it.each([
    ['email', 'ali'],
    ['email', `${'a'.repeat(250)}@x.tn`],
    ['phone', '1234'],
    ['firstName', ' '],
    ['firstName', 'a'.repeat(61)],
    ['lastName', ''],
    ['address', 'a'.repeat(201)],
    ['city', 'a'.repeat(81)],
    ['governorate', 'paris'],
    ['postalCode', '100'],
    ['locale', 'ar'],
    ['key', 'nope'],
    ['totalMillimes', -1],
  ])('refuses a wrong %s', (field, value) => {
    expect(checkoutSchema.safeParse({ ...form, [field]: value }).success).toBe(false)
  })

  it('says which fields the store must mark, missing or wrong', () => {
    expect(checkoutProblems({ email: 'ali', phone: '', firstName: 'Ali', governorate: '', postalCode: '12' })).toEqual({
      email: 'invalid',
      phone: 'missing',
      lastName: 'missing',
      address: 'missing',
      city: 'missing',
      governorate: 'missing',
      postalCode: 'invalid',
    })
    expect(checkoutProblems({ ...form, phone: '1234' })).toEqual({ phone: 'invalid' })
    expect(checkoutProblems(form)).toEqual({})
  })
})

describe('orders: the delivery', () => {
  const delivery: StoreDelivery = {
    freeFromMillimes: 200_000,
    governorates: { tunis: { area: 'Grand Tunis', daysFrom: 1, daysTo: 2, priceMillimes: 7_000 } },
  }

  it('costs the price of the governorate\'s area', () => {
    expect(deliveryCost(delivery, 'tunis', 89_500)).toEqual({ area: 'Grand Tunis', daysFrom: 1, daysTo: 2, priceMillimes: 7_000, free: false })
  })

  it('is free from the amount exactly', () => {
    expect(deliveryCost(delivery, 'tunis', 200_000)).toEqual({ area: 'Grand Tunis', daysFrom: 1, daysTo: 2, priceMillimes: 0, free: true })
    expect(deliveryCost({ ...delivery, freeFromMillimes: null }, 'tunis', 900_000)?.free).toBe(false)
  })

  it('has none for a governorate without a priced area', () => {
    expect(deliveryCost(delivery, 'sfax', 89_500)).toBeNull()
  })
})

describe('the e-mails that fit an order', () => {
  it('offers only the e-mails that still tell the truth about the order', () => {
    expect(emailsOf('toConfirm')).toEqual(['received', 'team'])
    expect(emailsOf('beingPrepared')).toEqual(['confirmed'])
    expect(emailsOf('onItsWay')).toEqual(['shipped'])
    expect(emailsOf('cancelled')).toEqual(['cancelled'])
    expect(emailsOf('delivered')).toEqual([])
    expect(emailsOf('returned')).toEqual([])
  })
})
