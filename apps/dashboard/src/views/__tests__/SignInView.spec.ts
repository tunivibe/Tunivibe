import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedOutPinia } from '@/test-utils/session'

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

function stubApi(signIn: () => Response, others = () => json(401)) {
  const fetch = vi.fn<Fetch>(async (url) => (url.endsWith('/auth/sign-in') ? signIn() : others()))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

async function fillAndSubmit(wrapper: Awaited<ReturnType<typeof mountAt>>['wrapper'], email: string, password: string) {
  await wrapper.get('input[type="email"]').setValue(email)
  await wrapper.get('input[type="password"]').setValue(password)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('SignInView', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('shows the sign-in form', async () => {
    stubApi(() => json(401))
    const { wrapper } = await mountAt('/connexion', signedOutPinia())
    expect(wrapper.get('h1').text()).toBe("Connexion à l'admin")
    expect(wrapper.text()).toContain("Réservé à l'équipe TUNIVIBE.")
    expect(wrapper.get('a[href="/mot-de-passe-oublie"]').text()).toBe('Mot de passe oublié ?')
  })

  it('says the e-mail or the password is wrong, and keeps the e-mail', async () => {
    stubApi(() => json(401, { message: 'Invalid e-mail or password' }))
    const { wrapper } = await mountAt('/connexion', signedOutPinia())
    await fillAndSubmit(wrapper, 'sadek@example.tn', 'mauvais mot de passe')
    expect(wrapper.get('[role="alert"]').text()).toContain('Connexion impossible.')
    expect(wrapper.get('[role="alert"]').text()).toContain("L'adresse e-mail ou le mot de passe n'est pas bon.")
    expect((wrapper.get('input[type="email"]').element as HTMLInputElement).value).toBe('sadek@example.tn')
  })

  it('says when the address is paused', async () => {
    stubApi(() => json(423, { minutesLeft: 15 }))
    const { wrapper } = await mountAt('/connexion', signedOutPinia())
    await fillAndSubmit(wrapper, 'sadek@example.tn', 'un mot de passe solide')
    expect(wrapper.get('[role="alert"]').text()).toContain("Trop d'essais. Réessaie dans 15 minutes.")
  })

  it('opens the page asked for after signing in', async () => {
    let isSignedIn = false
    stubApi(
      () => {
        isSignedIn = true
        return json(200, { id: 'm1', name: 'Sadek', email: 'sadek@example.tn' })
      },
      // The page it opens asks for its own list
      () => (isSignedIn ? json(200, []) : json(401)),
    )
    const { wrapper, router } = await mountAt('/connexion?suite=/drops', signedOutPinia())
    await fillAndSubmit(wrapper, 'sadek@example.tn', 'un mot de passe solide')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/drops'))
  })

  it('catches an invalid address before asking the API', async () => {
    const fetch = stubApi(() => json(200))
    const { wrapper } = await mountAt('/connexion', signedOutPinia())
    fetch.mockClear()
    await fillAndSubmit(wrapper, 'pas-un-email', 'un mot de passe solide')
    expect(wrapper.text()).toContain('Indique une adresse e-mail valide, par exemple nom@exemple.com.')
    expect(fetch).not.toHaveBeenCalled()
  })
})
