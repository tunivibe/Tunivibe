import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { iconNames, TvIcon } from '../index'

describe('TvIcon', () => {
  it.each(iconNames)('renders %s as a 24×24 icon hidden from screen readers', (name) => {
    const svg = mount(TvIcon, { props: { name } }).find('svg')
    expect(svg.attributes()).toMatchObject({
      viewBox: '0 0 24 24',
      'aria-hidden': 'true',
      focusable: 'false',
      width: '24',
      height: '24',
    })
    expect(svg.element.children.length).toBeGreaterThan(0)
  })

  it('takes a size', () => {
    const svg = mount(TvIcon, { props: { name: 'orders', size: 20 } }).find('svg')
    expect(svg.attributes('width')).toBe('20')
    expect(svg.attributes('height')).toBe('20')
  })

  it('has the eighteen icons of the design', () => {
    expect(iconNames).toHaveLength(18)
    // The hoodie page's "Paiement à la livraison" (features/hoodie-page.md)
    expect(iconNames).toContain('cash')
    expect(iconNames).toContain('more')
    // The shop's "Filtrer et trier" (features/shop.md)
    expect(iconNames).toContain('filter')
  })
})
