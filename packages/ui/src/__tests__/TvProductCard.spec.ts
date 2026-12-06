import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { TvProductCard, TvTape } from '../index'

const props = { name: 'Nuit', price: '89 TND', line: 'Ma phrase', photo: 'https://example.com/a.webp', alt: 'Nuit, Noir, photo 1' }

describe('TvProductCard', () => {
  it('shows the photo, the line, the name and the price', () => {
    const card = mount(TvProductCard, { props })
    expect(card.get('img').attributes()).toMatchObject({ src: props.photo, alt: props.alt })
    expect(card.getComponent(TvTape).text()).toBe('Ma phrase')
    expect(card.text()).toContain('Nuit')
    expect(card.text()).toContain('89 TND')
  })

  it('has no label without a line', () => {
    for (const line of [null, undefined, '']) {
      expect(mount(TvProductCard, { props: { ...props, line } }).findComponent(TvTape).exists()).toBe(false)
    }
  })

  it('keeps its empty frame without a photo, or when the file cannot be loaded', async () => {
    const without = mount(TvProductCard, { props: { ...props, photo: null } })
    expect(without.find('img').exists()).toBe(false)
    expect(without.find('.tv-card__frame').exists()).toBe(true)

    const broken = mount(TvProductCard, { props })
    await broken.get('img').trigger('error')
    expect(broken.find('img').exists()).toBe(false)
    // Another photo gets its own chance
    await broken.setProps({ photo: 'https://example.com/b.webp' })
    expect(broken.get('img').attributes('src')).toBe('https://example.com/b.webp')
  })
})
