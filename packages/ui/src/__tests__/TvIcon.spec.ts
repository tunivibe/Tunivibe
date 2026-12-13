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

  it('has the icons of the design, and those drawn the same way for the buttons', () => {
    expect(iconNames).toHaveLength(27)
    // From the design's dashboard: Export, Print delivery slips, Call the customer, Messages
    for (const name of ['download', 'print', 'phone', 'mail']) expect(iconNames).toContain(name)
    // Drawn in the set's way for the buttons
    for (const name of ['edit', 'check', 'trash', 'refresh']) expect(iconNames).toContain(name)
    // The dashboard's "Se déconnecter"
    expect(iconNames).toContain('sign-out')
    // The hoodie page's "Paiement à la livraison" (features/hoodie-page.md)
    expect(iconNames).toContain('cash')
    expect(iconNames).toContain('more')
    // The shop's "Filtrer et trier" (features/shop.md)
    expect(iconNames).toContain('filter')
  })
})
