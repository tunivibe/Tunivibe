import { describe, expect, it } from 'vitest'
import { addBagLineSchema, BAG_LIMITS, bagSecretSchema, setBagQuantitySchema } from '../index.js'

describe('the bag', () => {
  it('holds 15 minutes, 30 at most, with its limits', () => {
    expect(BAG_LIMITS).toEqual({ holdMinutes: 15, maxHeldMinutes: 30, perSize: 3, perBag: 10, keepDays: 30, actionsPer10Minutes: 60 })
  })

  it('reads a secret of 32 random bytes, in base64url', () => {
    expect(bagSecretSchema.safeParse('A'.repeat(43)).success).toBe(true)
    expect(bagSecretSchema.safeParse('aZ09-_'.repeat(7) + 'x').success).toBe(true)
    expect(bagSecretSchema.safeParse('A'.repeat(42)).success).toBe(false)
    expect(bagSecretSchema.safeParse('+'.repeat(43)).success).toBe(false)
  })

  it('adds one size of one colour of a hoodie', () => {
    expect(addBagLineSchema.parse({ slug: ' sweat-noir ', colour: ' noir ', size: 'm' })).toEqual({ slug: 'sweat-noir', colour: 'noir', size: 'm' })
    expect(addBagLineSchema.safeParse({ slug: 'x', colour: 'noir', size: 'xxxl' }).success).toBe(false)
  })

  it('sets a quantity of 0 to 3', () => {
    for (const quantity of [0, 1, 3]) expect(setBagQuantitySchema.parse({ quantity })).toEqual({ quantity })
    expect(setBagQuantitySchema.safeParse({ quantity: 4 }).success).toBe(false)
    expect(setBagQuantitySchema.safeParse({ quantity: 1.5 }).success).toBe(false)
  })
})
