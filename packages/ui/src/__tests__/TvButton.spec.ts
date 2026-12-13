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

  it('puts an icon before its words', () => {
    const w = mount(TvButton, { props: { icon: 'download', variant: 'secondary', size: 'md' }, slots: { default: 'Exporter' } })
    expect(w.find('svg').exists()).toBe(true)
    expect(w.find('svg').attributes('aria-hidden')).toBe('true')
    expect(w.text()).toBe('Exporter')
    expect(w.classes()).not.toContain('tv-button--icon')
  })

  it('is a square icon button when it has only an icon, named for screen readers', () => {
    const w = mount(TvButton, { props: { icon: 'edit', variant: 'secondary', size: 'sm' }, attrs: { 'aria-label': 'Modifier Hoodie Nuit', title: 'Modifier' } })
    expect(w.classes()).toContain('tv-button--icon')
    expect(w.attributes('aria-label')).toBe('Modifier Hoodie Nuit')
    expect(w.text()).toBe('')
  })

  it('has an outlined danger style for deleting', () => {
    const w = mount(TvButton, { props: { variant: 'danger', icon: 'trash' }, slots: { default: 'Supprimer ce hoodie' } })
    expect(w.classes()).toContain('tv-button--danger')
  })
})
