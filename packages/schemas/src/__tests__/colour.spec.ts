import { describe, expect, it } from 'vitest'
import { colourInputSchema } from '../index'

describe('colourInputSchema', () => {
  it('cleans a colour', () => {
    expect(colourInputSchema.parse({ nameFr: ' Noir ', nameEn: ' Black ', hex: '#0b0b0b' })).toEqual({
      nameFr: 'Noir',
      nameEn: 'Black',
      hex: '#0B0B0B',
    })
  })

  it('wants both names, at most 30 characters, and a colour code', () => {
    const colour = { nameFr: 'Noir', nameEn: 'Black', hex: '#0B0B0B' }
    expect(colourInputSchema.safeParse({ ...colour, nameFr: ' ' }).error!.issues[0]!.message).toBe('Indique un nom.')
    expect(colourInputSchema.safeParse({ ...colour, nameEn: '' }).success).toBe(false)
    expect(colourInputSchema.safeParse({ ...colour, nameFr: 'a'.repeat(31) }).success).toBe(false)
    for (const hex of ['white', '#FFF', 'FFFFFF', '#GGGGGG']) expect(colourInputSchema.safeParse({ ...colour, hex }).success).toBe(false)
  })
})
