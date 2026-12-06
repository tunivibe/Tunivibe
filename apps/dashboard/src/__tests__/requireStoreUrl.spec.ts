import { describe, expect, it } from 'vitest'
import { requireStoreUrl } from '../../requireStoreUrl'

describe('requireStoreUrl', () => {
  it('refuses to build without the store address', () => {
    expect(() => requireStoreUrl({})).toThrow(/VITE_STORE_URL/)
    expect(() => requireStoreUrl({ VITE_STORE_URL: '  ' })).toThrow(/VITE_STORE_URL/)
  })

  it('accepts the store address', () => {
    expect(requireStoreUrl({ VITE_STORE_URL: 'https://tuni-vibe.com/fr/' })).toBe('https://tuni-vibe.com/fr/')
  })
})
