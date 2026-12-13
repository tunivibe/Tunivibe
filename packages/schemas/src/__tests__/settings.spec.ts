import { describe, expect, it } from 'vitest'
import { settingsSchema, type SettingsDto } from '../index.js'

const settings: SettingsDto = {
  contactEmail: 'contact@tuni-vibe.com',
  contactPhone: '22345678',
  instagram: 'tunivibe',
  freeDeliveryFromMillimes: 200_000,
  returnDays: 14,
  areas: [
    { name: 'Grand Tunis', governorates: ['tunis', 'ariana', 'ben-arous', 'manouba'], daysFrom: 1, daysTo: 2, priceMillimes: 7_000 },
    { name: 'Autres gouvernorats', governorates: ['sfax'], daysFrom: 2, daysTo: 4, priceMillimes: null },
  ],
  companies: [{ name: 'Intigo', trackingUrl: 'https://exemple.tn/suivi/{numero}', hidden: false }],
}

const issue = (input: unknown) => settingsSchema.safeParse(input).error?.issues[0]

describe('Réglages', () => {
  it('reads the whole of Réglages', () => {
    expect(settingsSchema.parse({ ...settings, contactPhone: '+216 22 345 678', instagram: '@tunivibe' })).toEqual(settings)
  })

  it('accepts everything empty', () => {
    const empty = { contactEmail: null, contactPhone: null, instagram: null, freeDeliveryFromMillimes: null, returnDays: null, areas: [], companies: [] }
    expect(settingsSchema.parse(empty)).toEqual(empty)
  })

  it('refuses a governorate in two areas, at its place', () => {
    const twice = { ...settings, areas: [settings.areas[0], { ...settings.areas[1]!, governorates: ['sfax', 'tunis'] }] }
    expect(issue(twice)?.path).toEqual(['areas', 1, 'governorates'])
    expect(issue(twice)?.message).toBe('Tunis est déjà dans la zone « Grand Tunis ».')
  })

  it('refuses days from after days to', () => {
    expect(issue({ ...settings, areas: [{ ...settings.areas[0]!, daysFrom: 3, daysTo: 2 }] })?.path).toEqual(['areas', 0, 'daysTo'])
  })

  it('refuses a tracking link without {numero}, or not https', () => {
    expect(issue({ ...settings, companies: [{ ...settings.companies[0]!, trackingUrl: 'https://exemple.tn/suivi' }] })?.path).toEqual(['companies', 0, 'trackingUrl'])
    expect(issue({ ...settings, companies: [{ ...settings.companies[0]!, trackingUrl: 'http://exemple.tn/{numero}' }] })?.path).toEqual(['companies', 0, 'trackingUrl'])
  })

  it('refuses fewer than 10 days to send a hoodie back', () => {
    expect(issue({ ...settings, returnDays: 9 })?.path).toEqual(['returnDays'])
  })

  it('refuses a wrong e-mail, phone or Instagram account', () => {
    expect(issue({ ...settings, contactEmail: 'contact' })?.path).toEqual(['contactEmail'])
    expect(issue({ ...settings, contactPhone: '1234' })?.path).toEqual(['contactPhone'])
    expect(issue({ ...settings, instagram: 'tuni vibe!' })?.path).toEqual(['instagram'])
  })
})
