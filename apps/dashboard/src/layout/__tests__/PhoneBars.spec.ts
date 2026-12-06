import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, type Router } from 'vue-router'
import type { Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createAppRouter } from '@/router'
import { signedInPinia } from '@/test-utils/session'
import PhoneBars from '../PhoneBars.vue'

describe('PhoneBars', () => {
  let router: Router
  let pinia: Pinia
  let w: VueWrapper

  beforeEach(async () => {
    pinia = signedInPinia()
    router = createAppRouter(createMemoryHistory())
    await router.push('/commandes')
    w = mount(PhoneBars, { global: { plugins: [router, pinia] }, attachTo: document.body })
    await flushPromises()
  })

  afterEach(() => {
    w.unmount()
  })

  const plus = () => w.get('button[aria-controls="plus-panel"]')

  it('shows Commandes, Hoodies and Plus in the bottom bar', () => {
    expect(w.findAll('[data-test="bottom-bar"] > *').map((e) => e.text())).toEqual([
      'Commandes',
      'Hoodies',
      'Plus',
    ])
  })

  it('opens Plus with every section and the store link', async () => {
    expect(plus().attributes('aria-expanded')).toBe('false')
    await plus().trigger('click')
    expect(plus().attributes('aria-expanded')).toBe('true')
    const panel = w.get('#plus-panel').text()
    for (const label of ['Commandes', 'Hoodies', 'Drops', 'Réglages', 'Voir la boutique']) {
      expect(panel).toContain(label)
    }
  })

  it('closes Plus with Escape and gives focus back', async () => {
    await plus().trigger('click')
    await w.get('#plus-panel').trigger('keydown', { key: 'Escape' })
    expect(plus().attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(plus().element)
  })

  it('closes Plus with Escape while the focus is still on the Plus button', async () => {
    await plus().trigger('click')
    await plus().trigger('keydown', { key: 'Escape' })
    expect(plus().attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(plus().element)
  })

  it('closes Plus when choosing the section you are already on', async () => {
    await plus().trigger('click')
    const current = w.findAll('#plus-panel a').find((a) => a.text() === 'Commandes')!
    await current.trigger('click')
    expect(plus().attributes('aria-expanded')).toBe('false')
  })

  it('closes Plus with Escape wherever the focus is', async () => {
    await plus().trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(plus().attributes('aria-expanded')).toBe('false')
  })

  it('puts the Plus panel after the bottom bar, so Tab goes from Plus into the panel', () => {
    const bar = w.get('[data-test="bottom-bar"]').element
    const panel = w.get('#plus-panel').element
    expect(bar.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('stops the page behind from scrolling while Plus is open', async () => {
    await plus().trigger('click')
    expect(document.documentElement.style.overflow).toBe('hidden')
    await plus().trigger('click')
    expect(document.documentElement.style.overflow).toBe('')
  })

  it('shows who is signed in and Se déconnecter in Plus', async () => {
    await plus().trigger('click')
    expect(w.get('#plus-panel').text()).toContain('Sadek Omrane')
    expect(w.get('#plus-panel').text()).toContain('Se déconnecter')
  })

  it('closes Plus after choosing a section', async () => {
    await plus().trigger('click')
    await router.push('/reglages')
    await flushPromises()
    expect(plus().attributes('aria-expanded')).toBe('false')
  })
})
