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

  it('opens the store in a new tab', async () => {
    vi.stubEnv('VITE_STORE_URL', 'https://tuni-vibe.com/fr/')
    const w = await mountAt('/drops')
    const shop = w.find('a[target="_blank"]')
    expect(shop.text()).toBe('Voir la boutique')
    expect(shop.attributes('href')).toBe('https://tuni-vibe.com/fr/')
    expect(shop.attributes('rel')).toContain('noopener')
  })
})
