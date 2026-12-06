import { describe, expect, it } from 'vitest'
import { emailSchema, passwordSchema, setPasswordSchema, signInSchema } from '../index'

describe('emailSchema', () => {
  it('normalises an e-mail address', () => {
    expect(emailSchema.parse('  Sadek@Example.COM ')).toBe('sadek@example.com')
  })

  it.each(['', 'pas-un-email', `${'a'.repeat(250)}@x.tn`])('rejects %j', (value) => {
    expect(emailSchema.safeParse(value).success).toBe(false)
  })
})

describe('passwordSchema', () => {
  it('wants 12 to 256 characters, spaces kept', () => {
    expect(passwordSchema.safeParse('a'.repeat(11)).success).toBe(false)
    expect(passwordSchema.parse(' douze carac ')).toBe(' douze carac ')
    expect(passwordSchema.safeParse('a'.repeat(257)).success).toBe(false)
  })
})

describe('request bodies', () => {
  it('checks a sign-in body', () => {
    expect(signInSchema.parse({ email: 'A@B.TN', password: 'x'.repeat(12) })).toEqual({
      email: 'a@b.tn',
      password: 'x'.repeat(12),
    })
  })

  it('checks a new password body', () => {
    expect(setPasswordSchema.safeParse({ token: '', password: 'x'.repeat(12) }).success).toBe(false)
    expect(setPasswordSchema.safeParse({ token: 'abc', password: 'x'.repeat(12) }).success).toBe(true)
  })
})
