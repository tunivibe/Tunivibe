import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedOutPinia } from '@/test-utils/session'

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

describe('ForgotPasswordView', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('always says to check the e-mails after sending', async () => {
    const fetch = vi.fn<Fetch>(async () => json(204))
    vi.stubGlobal('fetch', fetch)
    const { wrapper } = await mountAt('/mot-de-passe-oublie', signedOutPinia())
    await wrapper.get('input[type="email"]').setValue('sadek@example.tn')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(fetch.mock.calls.some(([url]) => url.endsWith('/auth/password-link'))).toBe(true)
    expect(wrapper.text()).toContain('Vérifie tes e-mails.')
    expect(wrapper.text()).toContain('Si un compte utilise sadek@example.tn')
    expect(wrapper.text()).toContain('Renvoyer le lien')
  })
})

describe('NewPasswordView', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('sends the link and the new password, then opens Commandes', async () => {
    // Signed in by the new password, the dashboard opens Commandes, which asks for its orders
    const fetch = vi.fn<Fetch>(async (url) =>
      url.endsWith('/auth/password')
        ? json(200, { id: 'm1', name: 'Sadek', email: 'sadek@example.tn' })
        : url.includes('/admin/orders')
          ? json(200, { items: [], total: 0, page: 1, pages: 1, counts: { all: 0, toConfirm: 0, beingPrepared: 0, onItsWay: 0, delivered: 0, returned: 0, cancelled: 0 } })
          : json(401),
    )
    vi.stubGlobal('fetch', fetch)
    const { wrapper, router } = await mountAt('/nouveau-mot-de-passe?jeton=abc', signedOutPinia())
    expect(wrapper.get('h1').text()).toBe('Choisis ton mot de passe')
    await wrapper.get('input[type="password"]').setValue('mon nouveau mot de passe')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    const call = fetch.mock.calls.find(([url]) => url.endsWith('/auth/password'))!
    expect(JSON.parse(String(call[1]!.body))).toEqual({ token: 'abc', password: 'mon nouveau mot de passe' })
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/commandes'))
  })

  it('says when the link has expired or was used', async () => {
    vi.stubGlobal('fetch', vi.fn<Fetch>(async () => json(410)))
    const { wrapper } = await mountAt('/nouveau-mot-de-passe?jeton=abc', signedOutPinia())
    await wrapper.get('input[type="password"]').setValue('mon nouveau mot de passe')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Ce lien a expiré ou a déjà servi.')
    expect(wrapper.get('a[href="/mot-de-passe-oublie"]').text()).toBe('Demander un nouveau lien')
  })

  it('wants at least 12 characters', async () => {
    const fetch = vi.fn<Fetch>(async () => json(200))
    vi.stubGlobal('fetch', fetch)
    const { wrapper } = await mountAt('/nouveau-mot-de-passe?jeton=abc', signedOutPinia())
    fetch.mockClear()
    await wrapper.get('input[type="password"]').setValue('court')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Utilise au moins 12 caractères.')
    expect(fetch).not.toHaveBeenCalled()
  })
})
