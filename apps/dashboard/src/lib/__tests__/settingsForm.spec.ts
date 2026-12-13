import type { SettingsDto } from '@tunivibe/schemas'
import { describe, expect, it } from 'vitest'
import { toDto, toForm } from '@/lib/settingsForm'

const dto: SettingsDto = {
  contactEmail: 'contact@tuni-vibe.com',
  contactPhone: '71234567',
  instagram: 'tunivibe',
  freeDeliveryFromMillimes: 200_000,
  returnDays: 14,
  areas: [{ id: '00000000-0000-4000-8000-000000000001', name: 'Grand Tunis', governorates: ['tunis', 'ariana'], daysFrom: 1, daysTo: 2, priceMillimes: 7_500 }],
  companies: [{ id: '00000000-0000-4000-8000-000000000002', name: 'Intigo', trackingUrl: 'https://exemple.tn/suivi/{numero}', hidden: false }],
}

describe('the form of Réglages', () => {
  it('shows amounts in dinars and days as typed', () => {
    const form = toForm(dto)
    expect(form).toMatchObject({ contactEmail: 'contact@tuni-vibe.com', contactPhone: '71 234 567', instagram: 'tunivibe', freeDeliveryFrom: '200', returnDays: '14' })
    expect(form.areas[0]).toMatchObject({ name: 'Grand Tunis', governorates: ['tunis', 'ariana'], daysFrom: '1', daysTo: '2', price: '7,500' })
    expect(toForm({ ...dto, areas: [{ ...dto.areas[0]!, priceMillimes: null }] }).areas[0]!.price).toBe('')
  })

  it('reads it back as the API wants it', () => {
    expect(toDto(toForm(dto))).toEqual({ dto: { ...dto, contactPhone: '71 234 567' } })
  })

  it.each([
    ['8', 8_000],
    ['8,5', 8_500],
    ['8.500', 8_500],
    ['0', 0],
  ])('reads the price "%s"', (price, millimes) => {
    const form = toForm(dto)
    form.areas[0]!.price = price
    expect(toDto(form)).toMatchObject({ dto: { areas: [{ priceMillimes: millimes }] } })
  })

  it('leaves an empty price as none, and refuses one it can\'t read, at its field', () => {
    const form = toForm(dto)
    form.areas[0]!.price = ''
    expect(toDto(form)).toMatchObject({ dto: { areas: [{ priceMillimes: null }] } })
    form.areas[0]!.price = 'huit'
    form.areas[0]!.daysTo = 'deux'
    form.freeDeliveryFrom = 'beaucoup'
    expect(toDto(form)).toEqual({
      errors: {
        'areas.0.price': 'Indique un prix en dinars, par exemple 8 ou 8,500.',
        'areas.0.daysTo': 'Indique un nombre de jours.',
        freeDeliveryFrom: 'Indique un prix en dinars, par exemple 8 ou 8,500.',
      },
    })
  })

  it('gives the rules of Réglages at their fields', () => {
    const twice = toForm(dto)
    twice.areas.push({ key: 'new', name: 'Sud', governorates: ['tunis'], daysFrom: '3', daysTo: '5', price: '10' })
    expect(toDto(twice)).toEqual({ errors: { 'areas.1.governorates': 'Tunis est déjà dans la zone « Grand Tunis ».' } })
    const link = toForm(dto)
    link.companies[0]!.trackingUrl = 'https://exemple.tn'
    expect(toDto(link)).toEqual({ errors: { 'companies.0.trackingUrl': 'Un lien de suivi commence par https:// et contient {numero}.' } })
  })
})
