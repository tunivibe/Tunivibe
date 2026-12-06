import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { TvButton } from '../index'

describe('TvButton', () => {
  it('is a button by default', () => {
    const w = mount(TvButton, { slots: { default: 'Passer la commande' } })
    expect(w.element.tagName).toBe('BUTTON')
    expect(w.attributes('type')).toBe('button')
    expect(w.classes()).toEqual(expect.arrayContaining(['tv-button--primary', 'tv-button--lg']))
    expect(w.text()).toBe('Passer la commande')
  })

  it('is a link when given an address', () => {
    const w = mount(TvButton, { props: { href: '/fr/homme' } })
    expect(w.element.tagName).toBe('A')
    expect(w.attributes('href')).toBe('/fr/homme')
    expect(w.attributes('type')).toBeUndefined()
  })

  it('renders the given component with its attributes', () => {
    const Link = defineComponent({
      props: { to: { type: String, required: true } },
      setup: (props, { slots }) => () => h('a', { href: props.to }, slots.default?.()),
    })
    const w = mount(TvButton, {
      props: { as: Link, variant: 'secondary', size: 'md' },
      attrs: { to: '/hoodies' },
      slots: { default: 'Hoodies' },
    })
    expect(w.find('a').attributes('href')).toBe('/hoodies')
    expect(w.classes()).toEqual(expect.arrayContaining(['tv-button--secondary', 'tv-button--md']))
    expect(w.text()).toBe('Hoodies')
  })

  it('can submit a form', () => {
    expect(mount(TvButton, { props: { type: 'submit' } }).attributes('type')).toBe('submit')
  })
})
