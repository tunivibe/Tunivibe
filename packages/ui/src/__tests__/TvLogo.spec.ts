import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { TvLogo } from '../index'

describe('TvLogo', () => {
  it('is the word TUNIVIBE typed in capitals', () => {
    expect(mount(TvLogo).text()).toBe('TUNIVIBE')
  })

  it('is 32px by default', () => {
    expect(mount(TvLogo).attributes('style')).toContain('font-size: 32px')
  })

  it('takes a size', () => {
    expect(mount(TvLogo, { props: { size: 28 } }).attributes('style')).toContain('font-size: 28px')
  })

  it('never goes under 22px', () => {
    expect(mount(TvLogo, { props: { size: 12 } }).attributes('style')).toContain('font-size: 22px')
  })
})
