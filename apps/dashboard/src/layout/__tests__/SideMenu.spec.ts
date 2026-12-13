import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppRouter } from '@/router'
import { signedInPinia } from '@/test-utils/session'
import SideMenu from '../SideMenu.vue'

async function mountAt(path: string) {
  const pinia = signedInPinia()
  const router = createAppRouter(createMemoryHistory())
  await router.push(path)
  const wrapper = mount(SideMenu, { global: { plugins: [router, pinia] } })
  await flushPromises()
  return wrapper
}

describe('SideMenu', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('lists the Phase 1 sections in order', async () => {
    const w = await mountAt('/drops')
    expect(w.findAll('nav[aria-label="Sections"] a').map((a) => a.text())).toEqual([
      'Commandes',
      'Hoodies',
      'Drops',
      'Réglages',
    ])
  })

  it('marks the current section', async () => {
    const w = await mountAt('/drops')
    expect(w.find('a[aria-current="page"]').text()).toBe('Drops')
  })

  it('keeps its section marked inside a hoodie', async () => {
    for (const path of ['/hoodies/nouveau', '/hoodies/abc', '/hoodies?page=2']) {
      const w = await mountAt(path)
      expect(w.findAll('[aria-current="page"]').map((link) => link.text())).toEqual(['Hoodies'])
    }
  })

  it('opens the store in a new tab', async () => {
    vi.stubEnv('VITE_STORE_URL', 'https://tuni-vibe.com/fr/')
    const w = await mountAt('/drops')
    const shop = w.find('a[target="_blank"]')
    expect(shop.text()).toBe('Voir la boutique')
    expect(shop.attributes('href')).toBe('https://tuni-vibe.com/fr/')
    expect(shop.attributes('rel')).toContain('noopener')
  })

  it('shows who is signed in, and signs out', async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetch)
    const pinia = signedInPinia()
    const router = createAppRouter(createMemoryHistory())
    await router.push('/drops')
    const w = mount(SideMenu, { global: { plugins: [router, pinia] } })
    await flushPromises()
    expect(w.get('.side__me').text()).toContain('Sadek Omrane')
    // Their initials beside the name, and a sign-out row with its icon, as the menu's rows
    expect(w.get('.side__initials').text()).toBe('SO')
    expect(w.get('.side__initials').attributes('aria-hidden')).toBe('true')
    expect(w.get('button.side__sign-out').classes()).toContain('side__link')
    expect(w.find('button.side__sign-out svg').exists()).toBe(true)
    await w.get('button.side__sign-out').trigger('click')
    await flushPromises()
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/auth/sign-out'))).toBe(true)
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('connexion'))
    vi.unstubAllGlobals()
  })
})
