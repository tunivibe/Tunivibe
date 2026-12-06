import { createMemoryHistory } from 'vue-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { signedInPinia } from '@/test-utils/session'
import { createAppRouter } from '../index'

describe('router', () => {
  beforeEach(() => {
    signedInPinia()
  })

  it('opens Commandes from /', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/')
    expect(router.currentRoute.value.path).toBe('/commandes')
  })

  it('sends an unknown address to Commandes', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/nimporte')
    expect(router.currentRoute.value.path).toBe('/commandes')
  })

  it('opens Réglages directly', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/reglages')
    expect(router.currentRoute.value.path).toBe('/reglages')
    expect(router.currentRoute.value.meta.title).toBe('Réglages')
  })

  it('names the browser tab after the section', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/drops')
    expect(document.title).toBe('Drops · TUNIVIBE Admin')
  })

  it('keeps the name of the page when leaving it is refused', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/drops')
    router.beforeEach(() => false)
    await router.push('/reglages')
    expect(document.title).toBe('Drops · TUNIVIBE Admin')
  })
})
