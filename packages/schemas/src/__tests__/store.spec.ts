import { describe, expect, it } from 'vitest'
import { HOME_LIMITS, storeHomeQuerySchema } from '../index.js'

describe('the home page query', () => {
  it('reads a near slug, and nothing else', () => {
    expect(storeHomeQuerySchema.parse({ near: ' sweat-noir ' })).toEqual({ near: 'sweat-noir' })
    expect(storeHomeQuerySchema.parse({})).toEqual({})
    expect(storeHomeQuerySchema.safeParse({ near: '' }).success).toBe(false)
    expect(storeHomeQuerySchema.safeParse({ near: 'x'.repeat(121) }).success).toBe(false)
  })

  it('shows four hoodies and three lines', () => {
    expect(HOME_LIMITS).toEqual({ hoodies: 4, lines: 3 })
  })
})
