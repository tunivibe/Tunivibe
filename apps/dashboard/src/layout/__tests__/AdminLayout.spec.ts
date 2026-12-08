import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, RouterView } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createAppRouter } from '@/router'
import { signedInPinia } from '@/test-utils/session'
import AdminLayout from '../AdminLayout.vue'

async function mountAt(path: string) {
  const pinia = signedInPinia()
  const router = createAppRouter(createMemoryHistory())
  await router.push(path)
  const w = mount(AdminLayout, {
    global: { plugins: [router, pinia] },
    slots: { default: () => h(RouterView) },
    attachTo: document.body,
  })
  await flushPromises()
  return w
}

describe('AdminLayout', () => {
  // The pages ask for their lists, which don't matter here: never answer
  beforeEach(() => vi.stubGlobal('fetch', () => new Promise(() => {})))
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    ['/commandes', 'Commandes'],
    ['/hoodies', 'Hoodies'],
    ['/drops', 'Drops'],
    ['/reglages', 'Réglages'],
  ])('shows the page of %s', async (path, title) => {
    const w = await mountAt(path)
    expect(w.get('main h1').text()).toBe(title)
    w.unmount()
  })

  it('keeps the keyboard out of the page while Plus is open', async () => {
    const w = await mountAt('/commandes')
    await w.get('button[aria-controls="plus-panel"]').trigger('click')
    expect(w.get('main').attributes('inert')).toBeDefined()
    await w.get('button[aria-controls="plus-panel"]').trigger('click')
    expect(w.get('main').attributes('inert')).toBeUndefined()
    w.unmount()
  })

  it('moves the focus to the page content after choosing a section in Plus', async () => {
    const w = await mountAt('/commandes')
    await w.get('button[aria-controls="plus-panel"]').trigger('click')
    await w.findAll('#plus-panel a').find((a) => a.text() === 'Réglages')!.trigger('click')
    await vi.waitFor(() => expect(w.get('main h1').text()).toBe('Réglages'))
    expect(document.activeElement).toBe(w.get('main').element)
    w.unmount()
  })
})
