import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { TvTape } from '../index'

describe('TvTape', () => {
  it('shows the line exactly as typed', () => {
    const tape = mount(TvTape, { props: { text: 'Win MAŠI ?' } })
    expect(tape.text()).toBe('Win MAŠI ?')
    expect(tape.attributes('style')).toContain('font-size: 18px')
  })

  it('takes another size', () => {
    expect(mount(TvTape, { props: { text: 'a', size: 30 } }).attributes('style')).toContain('font-size: 30px')
  })
})
