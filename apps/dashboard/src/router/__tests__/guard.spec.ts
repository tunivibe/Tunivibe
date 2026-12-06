import { createMemoryHistory } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { signedInPinia, signedOutPinia } from '@/test-utils/session'
import { createAppRouter, safeNext } from '../index'

describe('sign-in guard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends a signed-out visitor to the sign-in page, remembering the page', async () => {
    signedOutPinia()
    vi.stubGlobal('fetch', vi.fn<() => Promise<Response>>(async () => new Response(null, { status: 401 })))
    const router = createAppRouter(createMemoryHistory())
    await router.push('/drops')
    expect(router.currentRoute.value.name).toBe('connexion')
    expect(router.currentRoute.value.query.suite).toBe('/drops')
  })

  it('lets a signed-in member through', async () => {
    signedInPinia()
    const router = createAppRouter(createMemoryHistory())
    await router.push('/drops')
    expect(router.currentRoute.value.path).toBe('/drops')
  })

  it('opens the sign-in pages to everyone', async () => {
    signedOutPinia()
    vi.stubGlobal('fetch', vi.fn<() => Promise<Response>>(async () => new Response(null, { status: 401 })))
    const router = createAppRouter(createMemoryHistory())
    for (const path of ['/connexion', '/mot-de-passe-oublie', '/nouveau-mot-de-passe?jeton=abc']) {
      await router.push(path)
      expect(router.currentRoute.value.fullPath).toBe(path)
    }
  })
})

describe('safeNext', () => {
  it('keeps a page of the dashboard', () => {
    expect(safeNext('/drops')).toBe('/drops')
    expect(safeNext('/hoodies?filtre=homme')).toBe('/hoodies?filtre=homme')
  })

  it.each(['https://autre-site.example', '//autre-site.example', '/\\autre-site.example', undefined, 42])(
    'never leaves the dashboard for %j',
    (value) => {
      expect(safeNext(value)).toBe('/commandes')
    },
  )
})
