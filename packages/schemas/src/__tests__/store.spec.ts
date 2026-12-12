import { describe, expect, it } from 'vitest'
import { HOME_LIMITS, HOODIE_PAGE_LIMITS, SHOP_LIMITS, storeHomeQuerySchema, storeHoodieParamsSchema, storeShopQuerySchema } from '../index.js'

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

describe('the shop', () => {
  it('opens one of its three doors only', () => {
    for (const door of ['men', 'women', 'drop']) expect(storeShopQuerySchema.parse({ for: door })).toEqual({ for: door })
    expect(storeShopQuerySchema.safeParse({ for: 'all' }).success).toBe(false)
    expect(storeShopQuerySchema.safeParse({ for: '' }).success).toBe(false)
    expect(storeShopQuerySchema.safeParse({}).success).toBe(false)
  })

  it('shows 12 hoodies at a time and calls a hoodie new for 14 days', () => {
    expect(SHOP_LIMITS).toEqual({ page: 12, newDays: 14 })
  })
})

describe('the hoodie page', () => {
  it('reads a hoodie address of 1 to 120 characters', () => {
    expect(storeHoodieParamsSchema.parse({ slug: ' sweat-noir ' })).toEqual({ slug: 'sweat-noir' })
    expect(storeHoodieParamsSchema.safeParse({ slug: '' }).success).toBe(false)
    expect(storeHoodieParamsSchema.safeParse({ slug: 'x'.repeat(121) }).success).toBe(false)
  })

  it('suggests four hoodies at most', () => {
    expect(HOODIE_PAGE_LIMITS).toEqual({ alsoLike: 4 })
  })
})
