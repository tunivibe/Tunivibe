import type { SettingsDto } from '@tunivibe/schemas'
import { flushPromises, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'
import { installDialog } from '@/test-utils/dialog'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedInPinia } from '@/test-utils/session'

const ALL = ['tunis', 'ariana', 'ben-arous', 'manouba', 'nabeul', 'zaghouan', 'bizerte', 'beja', 'jendouba', 'kef', 'siliana', 'sousse', 'monastir', 'mahdia', 'sfax', 'kairouan', 'kasserine', 'sidi-bouzid', 'gabes', 'medenine', 'tataouine', 'gafsa', 'tozeur', 'kebili'] as const
const fresh: SettingsDto = {
  contactEmail: null,
  contactPhone: null,
  instagram: null,
  freeDeliveryFromMillimes: null,
  returnDays: null,
  areas: [{ id: '00000000-0000-4000-8000-000000000001', name: 'Toute la Tunisie', governorates: [...ALL], daysFrom: 2, daysTo: 4, priceMillimes: null }],
  companies: [],
}

beforeAll(installDialog)

describe('SettingsView', () => {
  let wrapper: VueWrapper
  let router: Router
  let answer: (method: string, body: unknown) => Response
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (_url, init) =>
    answer(init?.method ?? 'GET', init?.body ? JSON.parse(String(init.body)) : undefined),
  )
  const puts = () => fetch.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([, init]) => JSON.parse(String(init!.body)))

  beforeEach(() => {
    vi.stubGlobal('fetch', fetch)
    answer = (method, body) => (method === 'PUT' ? json(200, body) : json(200, fresh))
  })
  afterEach(() => {
    wrapper.unmount()
    fetch.mockClear()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function open() {
    ;({ wrapper, router } = await mountAt('/reglages', signedInPinia()))
    await vi.waitFor(() => expect(wrapper.find('.settings__area').exists()).toBe(true))
    await flushPromises()
  }
  const button = (text: string, within: Pick<DOMWrapper<Element>, 'findAll'> = wrapper as Pick<DOMWrapper<Element>, 'findAll'>) =>
    within.findAll('button').find((one) => one.text() === text || one.attributes('aria-label') === text)!
  const field = (label: string, within: Pick<DOMWrapper<Element>, 'findAll' | 'get'> = wrapper as unknown as Pick<DOMWrapper<Element>, 'findAll' | 'get'>) => {
    const found = within.findAll('label').find((one) => one.text() === label)!
    return wrapper.get<HTMLInputElement>(`[id="${found.attributes('for')}"]`)
  }
  const area = (index: number) => wrapper.findAll('.settings__area')[index]!
  const save = async () => {
    await button('Enregistrer les modifications').trigger('click')
    await flushPromises()
  }

  it('shows Réglages as saved, with the area that has no price yet', async () => {
    await open()
    expect(wrapper.get('h1').text()).toBe('Réglages')
    expect(wrapper.text()).toContain('Boutique')
    expect(wrapper.text()).toContain('Livraison')
    expect(wrapper.text()).toContain('Transporteurs')
    expect(wrapper.text()).toContain('Retours')
    expect(wrapper.text()).toContain('Paiement à la livraison')
    expect(field('Nom de la zone', area(0)).element.value).toBe('Toute la Tunisie')
    expect(field('Prix en TND', area(0)).element.value).toBe('')
    expect(field('Prix en TND', area(0)).attributes('placeholder')).toBe('[Prix à définir]')
    expect(area(0).findAll('input[type="checkbox"]:checked')).toHaveLength(24)
  })

  it('saves the whole page once', async () => {
    await open()
    await field('E-mail de contact').setValue('contact@tuni-vibe.com')
    await field('Prix en TND', area(0)).setValue('8')
    await button('Ajouter un transporteur').trigger('click')
    await field('Nom du transporteur').setValue('Intigo')
    await field('Jours pour renvoyer un hoodie').setValue('14')
    await save()
    expect(puts()).toEqual([
      {
        ...fresh,
        contactEmail: 'contact@tuni-vibe.com',
        returnDays: 14,
        areas: [{ ...fresh.areas[0], priceMillimes: 8_000 }],
        companies: [{ name: 'Intigo', trackingUrl: null, hidden: false }],
      },
    ])
    expect(wrapper.text()).toContain('Réglages enregistrés.')
  })

  it('shows each field the API refused', async () => {
    answer = (method) =>
      method === 'PUT' ? json(400, { message: 'Invalid input', issues: [{ path: 'contactEmail', message: 'Indique une adresse e-mail valide, par exemple nom@exemple.com.' }] }) : json(200, fresh)
    await open()
    await field('E-mail de contact').setValue('contact@exemple')
    await save()
    expect(wrapper.text()).toContain('Indique une adresse e-mail valide, par exemple nom@exemple.com.')
    expect(field('E-mail de contact').attributes('aria-invalid')).toBe('true')
  })

  it('marks a governorate already in another area', async () => {
    await open()
    // Adding and removing are outlined buttons, removing in the error colour
    expect(button('Ajouter une zone')!.classes()).toContain('tv-button--secondary')
    expect(wrapper.get('button[aria-label^="Retirer la zone"]').classes()).toContain('tv-button--danger')
    await button('Ajouter une zone').trigger('click')
    const tunis = area(1).findAll('label').find((one) => one.text().startsWith('Tunis'))!
    expect(tunis.text()).toBe('Tunis (Toute la Tunisie)')
    expect(tunis.get('input').attributes('disabled')).toBeDefined()
    await area(0).findAll('input[type="checkbox"]').find((one) => (one.element as HTMLInputElement).value === 'sfax')!.setValue(false)
    expect(area(1).findAll('label').find((one) => one.text().startsWith('Sfax'))!.get('input').attributes('disabled')).toBeUndefined()
  })

  it('refuses what it can read as wrong, before sending', async () => {
    await open()
    await field('Prix en TND', area(0)).setValue('huit')
    await save()
    expect(puts()).toHaveLength(0)
    expect(wrapper.text()).toContain('Indique un prix en dinars, par exemple 8 ou 8,500.')
  })

  it('asks before leaving with changes', async () => {
    await open()
    await field('Téléphone de contact').setValue('71 234 567')
    await router.push('/commandes')
    await flushPromises()
    const question = wrapper.get<HTMLDialogElement>('dialog.confirm')
    expect(question.element.open).toBe(true)
    expect(question.text()).toContain('Quitter sans enregistrer ?')
    expect(router.currentRoute.value.path).toBe('/reglages')
  })
})
