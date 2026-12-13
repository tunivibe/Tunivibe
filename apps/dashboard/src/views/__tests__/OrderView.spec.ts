import type { OrderDetail, SettingsDto } from '@tunivibe/schemas'
import { actionsOf } from '@tunivibe/schemas'
import { flushPromises, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { installDialog } from '@/test-utils/dialog'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedInPinia } from '@/test-utils/session'

const COMPANY = '00000000-0000-4000-8000-000000000001'
const order = (overrides: Partial<OrderDetail> = {}): OrderDetail => {
  const status = overrides.status ?? 'toConfirm'
  return {
    number: 'TV-1001',
    status,
    placedAt: '2026-12-13T13:05:00.000Z',
    locale: 'fr',
    customer: { firstName: 'Ali', lastName: 'Ben Salah', email: 'ali@exemple.tn', phone: '22345678' },
    address: { firstName: 'Ali', lastName: 'Ben Salah', address: '12 rue de Marseille', city: 'Tunis', governorate: 'tunis', postalCode: '1000' },
    lines: [{ name: 'Hoodie Nuit', line: 'Ma phrase', colourNameFr: 'Noir', colourNameEn: 'Black', size: 'm', quantity: 2, priceMillimes: 89_000, photo: null }],
    payment: 'cashOnDelivery',
    subtotalMillimes: 178_000,
    deliveryMillimes: 8_000,
    totalMillimes: 186_000,
    delivery: { area: 'Grand Tunis', daysFrom: 1, daysTo: 2 },
    deliveryCompany: null,
    trackingNumber: null,
    note: '',
    earlierOrders: 1,
    refused: 1,
    noAnswers: 0,
    events: [{ type: 'placed', at: '2026-12-13T13:05:00.000Z', by: null, detail: {} }],
    failedEmails: [],
    actions: actionsOf(status),
    ...overrides,
  }
}
const settings: SettingsDto = {
  contactEmail: null, contactPhone: null, instagram: null, freeDeliveryFromMillimes: null, returnDays: null, areas: [],
  companies: [{ id: COMPANY, name: 'Intigo', trackingUrl: null, hidden: false }, { id: '00000000-0000-4000-8000-000000000002', name: 'Ancien', trackingUrl: null, hidden: true }],
}

beforeAll(installDialog)

describe('OrderView', () => {
  let wrapper: VueWrapper
  let api: Record<string, (body: unknown) => Response>
  const calls: { what: string; body: unknown }[] = []
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
    const what = `${init?.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/api/, '')}`
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ what, body })
    return (api[what] ?? (() => json(404)))(body)
  })
  const sent = (what: string) => calls.filter((call) => call.what === what)

  beforeEach(() => {
    calls.length = 0
    vi.stubGlobal('fetch', fetch)
    api = { 'GET /admin/orders/TV-1001': () => json(200, order()), 'GET /admin/settings': () => json(200, settings) }
  })
  afterEach(() => {
    wrapper.unmount()
    fetch.mockClear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  async function open() {
    ;({ wrapper } = await mountAt('/commandes/TV-1001', signedInPinia()))
    await vi.waitFor(() => expect(wrapper.find('.order').exists()).toBe(true))
    await flushPromises()
  }
  const button = (text: string, within: Pick<DOMWrapper<Element>, 'findAll'> = wrapper as Pick<DOMWrapper<Element>, 'findAll'>) =>
    within.findAll('button').find((one) => one.text() === text || one.attributes('aria-label') === text)
  const field = (label: string) => {
    const found = wrapper.findAll('label').find((one) => one.text() === label)!
    return wrapper.get<HTMLInputElement>(`[id="${found.attributes('for')}"]`)
  }
  const question = () => wrapper.get<HTMLDialogElement>('dialog.confirm')
  const actions = () => wrapper.findAll('.order__actions button').map((one) => one.text())

  it('shows the order, and offers the actions of each status', async () => {
    await open()
    expect(wrapper.get('h1').text()).toContain('Commande TV-1001')
    expect(wrapper.get('h1').text()).toContain('À confirmer')
    const text = wrapper.text()
    for (const words of ['Hoodie Nuit', 'Noir, taille M', '178 TND', 'Paiement à la livraison : le livreur encaisse 186 TND.', 'Ali Ben Salah', '22 345 678', 'ali@exemple.tn', '12 rue de Marseille', 'Tunis, Tunis', 'Commandes avant celle-ci', 'Colis refusés', 'Commande passée', 'Appelle le client avant de confirmer']) {
      expect(text).toContain(words)
    }
    // On a phone the quantity sits under the colour, so it says what it is
    expect(wrapper.get('.order__line').text()).toContain('Quantité 2')
    expect(actions()).toEqual(['Confirmer la commande', 'Pas de réponse', 'Annuler la commande', 'Corriger'])
    expect(wrapper.get('a.order__slip').attributes('href')).toBe('/commandes/bons?numeros=TV-1001')

    api['GET /admin/orders/TV-1001'] = () => json(200, order({ status: 'beingPrepared' }))
    wrapper.unmount()
    await open()
    expect(actions()).toEqual(['Annuler la commande', 'Corriger'])
    expect(button('Expédier')).toBeDefined()

    api['GET /admin/orders/TV-1001'] = () => json(200, order({ status: 'onItsWay', deliveryCompany: { id: COMPANY, name: 'Intigo' }, trackingNumber: 'AB12' }))
    wrapper.unmount()
    await open()
    expect(actions()).toEqual(['Marquer livrée', 'Marquer retournée'])
    expect(button('Corriger le numéro')).toBeDefined()

    api['GET /admin/orders/TV-1001'] = () => json(200, order({ status: 'delivered' }))
    wrapper.unmount()
    await open()
    expect(actions()).toEqual([])
  })

  it('confirms, and reloads when the order changed', async () => {
    api['POST /admin/orders/TV-1001/confirm'] = () => json(200, order({ status: 'beingPrepared' }))
    await open()
    await button('Confirmer la commande')!.trigger('click')
    await flushPromises()
    expect(sent('POST /admin/orders/TV-1001/confirm')[0]!.body).toEqual({ from: 'toConfirm' })
    expect(wrapper.get('h1').text()).toContain('En préparation')

    api['POST /admin/orders/TV-1001/cancel'] = () => json(409, { reason: 'changed' })
    api['GET /admin/orders/TV-1001'] = () => json(200, order({ status: 'onItsWay' }))
    await button('Annuler la commande')!.trigger('click')
    await button('Annuler la commande', question())!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Cette commande a changé. Recharge-la.')
    expect(sent('GET /admin/orders/TV-1001').length).toBeGreaterThan(1)
    expect(wrapper.get('h1').text()).toContain('En route')
  })

  it('notes an unanswered call', async () => {
    api['POST /admin/orders/TV-1001/no-answer'] = () =>
      json(200, order({ noAnswers: 1, events: [...order().events, { type: 'noAnswer', at: '2026-12-13T15:00:00.000Z', by: 'Sadek', detail: {} }] }))
    await open()
    await button('Pas de réponse')!.trigger('click')
    await flushPromises()
    expect(sent('POST /admin/orders/TV-1001/no-answer')).toHaveLength(1)
    expect(wrapper.text()).toContain('1 appel sans réponse')
    expect(wrapper.get('.order__history').text()).toContain('Appel sans réponse')
    expect(wrapper.get('.order__history').text()).toContain('par Sadek')
  })

  it('asks before cancelling or marking returned', async () => {
    api['POST /admin/orders/TV-1001/cancel'] = () => json(200, order({ status: 'cancelled' }))
    await open()
    await button('Annuler la commande')!.trigger('click')
    expect(question().element.open).toBe(true)
    expect(question().text()).toContain('Annuler la commande TV-1001 ?')
    expect(question().text()).toContain('Les pièces reviennent en stock et le client reçoit un e-mail.')
    await button('Garder la commande', question())!.trigger('click')
    expect(sent('POST /admin/orders/TV-1001/cancel')).toHaveLength(0)
    await button('Annuler la commande')!.trigger('click')
    await button('Annuler la commande', question())!.trigger('click')
    await flushPromises()
    expect(sent('POST /admin/orders/TV-1001/cancel')[0]!.body).toEqual({ from: 'toConfirm' })

    api['GET /admin/orders/TV-1001'] = () => json(200, order({ status: 'onItsWay' }))
    api['POST /admin/orders/TV-1001/return'] = () => json(200, order({ status: 'returned' }))
    wrapper.unmount()
    await open()
    await button('Marquer retournée')!.trigger('click')
    expect(question().text()).toContain('Marquer la commande TV-1001 retournée ?')
    expect(question().text()).toContain('Les pièces reviennent en stock et le colis compte comme refusé pour ce numéro.')
    await button('Marquer retournée', question())!.trigger('click')
    await flushPromises()
    expect(sent('POST /admin/orders/TV-1001/return')[0]!.body).toEqual({ from: 'onItsWay' })
  })

  it('ships with a company and a number', async () => {
    api['GET /admin/orders/TV-1001'] = () => json(200, order({ status: 'beingPrepared' }))
    api['POST /admin/orders/TV-1001/ship'] = () => json(200, order({ status: 'onItsWay', deliveryCompany: { id: COMPANY, name: 'Intigo' }, trackingNumber: 'AB12' }))
    await open()
    const companies = wrapper.get('select[aria-label="Transporteur"]').findAll('option').map((one) => one.text())
    expect(companies).toEqual(['Choisis un transporteur', 'Intigo'])
    await button('Expédier')!.trigger('click')
    expect(wrapper.text()).toContain('Indique le numéro de suivi.')
    expect(sent('POST /admin/orders/TV-1001/ship')).toHaveLength(0)
    await wrapper.get('select[aria-label="Transporteur"]').setValue(COMPANY)
    await field('Numéro de suivi').setValue('AB12')
    await button('Expédier')!.trigger('click')
    await flushPromises()
    expect(sent('POST /admin/orders/TV-1001/ship')[0]!.body).toEqual({ from: 'beingPrepared', companyId: COMPANY, trackingNumber: 'AB12' })
    expect(wrapper.get('h1').text()).toContain('En route')
  })

  it('corrects the details, refusing a governorate with another delivery price', async () => {
    api['PUT /admin/orders/TV-1001/details'] = () =>
      json(409, { reason: 'deliveryPrice', message: 'La livraison dans ce gouvernorat coûte un autre prix : annule la commande et laisse le client commander à nouveau.' })
    await open()
    await button('Corriger')!.trigger('click')
    expect(field('Téléphone').element.value).toBe('22 345 678')
    await field('Téléphone').setValue('98 765 432')
    await wrapper.get('select[aria-label="Gouvernorat"]').setValue('gabes')
    await button('Enregistrer')!.trigger('click')
    await flushPromises()
    expect(sent('PUT /admin/orders/TV-1001/details')[0]!.body).toEqual({
      from: 'toConfirm', firstName: 'Ali', lastName: 'Ben Salah', email: 'ali@exemple.tn', phone: '98 765 432', address: '12 rue de Marseille', city: 'Tunis', governorate: 'gabes', postalCode: '1000',
    })
    expect(wrapper.text()).toContain('La livraison dans ce gouvernorat coûte un autre prix : annule la commande et laisse le client commander à nouveau.')

    api['PUT /admin/orders/TV-1001/details'] = () => json(200, order({ customer: { ...order().customer, phone: '98765432' } }))
    await wrapper.get('select[aria-label="Gouvernorat"]').setValue('tunis')
    await button('Enregistrer')!.trigger('click')
    await flushPromises()
    expect(wrapper.find('form.order__correct').exists()).toBe(false)
    expect(wrapper.text()).toContain('98 765 432')
  })

  it('says which field to fix in a correction, before sending and when the shop refuses one', async () => {
    await open()
    await button('Corriger')!.trigger('click')
    await field('Téléphone').setValue('123')
    await button('Enregistrer')!.trigger('click')
    await flushPromises()
    expect(sent('PUT /admin/orders/TV-1001/details')).toHaveLength(0)
    expect(wrapper.get('form.order__correct').text()).toContain('Indique un numéro tunisien à 8 chiffres.')
    expect(field('Téléphone').attributes('aria-invalid')).toBe('true')

    api['PUT /admin/orders/TV-1001/details'] = () => json(400, { message: 'Invalid input', issues: [{ path: 'city', message: 'Indique la ville.' }] })
    await field('Téléphone').setValue('98 765 432')
    await button('Enregistrer')!.trigger('click')
    await flushPromises()
    expect(sent('PUT /admin/orders/TV-1001/details')).toHaveLength(1)
    expect(field('Ville').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('form.order__correct').text()).toContain('Indique la ville.')
    expect(wrapper.text()).not.toContain('Vérifie ta connexion')
  })

  it('says in the history what a correction changed', async () => {
    const corrected = { type: 'detailsCorrected' as const, at: '2026-12-13T13:06:00.000Z', by: 'Sadek', detail: { before: { phone: '22345678', city: 'Tunis' }, after: { phone: '98765432', city: 'Ariana' } } }
    api['GET /admin/orders/TV-1001'] = () => json(200, order({ events: [...order().events, corrected] }))
    await open()
    expect(wrapper.get('.order__history').text()).toContain('Coordonnées corrigées : téléphone 22 345 678 → 98 765 432, ville Tunis → Ariana')
  })

  it('sends an e-mail again', async () => {
    api['GET /admin/orders/TV-1001'] = () =>
      json(200, order({ failedEmails: ['received'], events: [...order().events, { type: 'emailFailed', at: '2026-12-13T13:05:01.000Z', by: null, detail: { email: 'received' } }] }))
    api['POST /admin/orders/TV-1001/emails/received'] = () => json(200, { sent: true })
    await open()
    expect(wrapper.get('.order__history').text()).toContain('E-mail non envoyé : réception')
    api['GET /admin/orders/TV-1001'] = () => json(200, order())
    await button('Renvoyer')!.trigger('click')
    await flushPromises()
    expect(sent('POST /admin/orders/TV-1001/emails/received')).toHaveLength(1)
    expect(button('Renvoyer')).toBeUndefined()
  })

  it('offers again only an e-mail that fits the order, and after a corrected address', async () => {
    const failed = { type: 'emailFailed' as const, at: '2026-12-13T13:05:01.000Z', by: null, detail: { email: 'received' } }
    api['GET /admin/orders/TV-1001'] = () => json(200, order({ status: 'cancelled', failedEmails: ['received'], events: [...order().events, failed] }))
    await open()
    expect(button('Renvoyer')).toBeUndefined()
    wrapper.unmount()

    const corrected = { type: 'detailsCorrected' as const, at: '2026-12-13T13:06:00.000Z', by: 'Sadek', detail: { before: { email: 'ali@exemple.tn' }, after: { email: 'ali@exemple.com' } } }
    api['GET /admin/orders/TV-1001'] = () => json(200, order({ events: [...order().events, { type: 'emailSent' as const, at: '2026-12-13T13:05:01.000Z', by: null, detail: { email: 'received' } }, corrected] }))
    api['POST /admin/orders/TV-1001/emails/received'] = () => json(200, { sent: true })
    await open()
    await button("Renvoyer l'e-mail : réception")!.trigger('click')
    await flushPromises()
    expect(sent('POST /admin/orders/TV-1001/emails/received')).toHaveLength(1)
  })

  it('saves the note', async () => {
    api['PUT /admin/orders/TV-1001/note'] = (body) => json(200, order({ note: (body as { note: string }).note }))
    await open()
    expect(wrapper.text()).toContain('Seuls toi et ton équipe la voyez.')
    await wrapper.get('textarea').setValue('Appeler après 18 h')
    await button('Enregistrer la note')!.trigger('click')
    await flushPromises()
    expect(sent('PUT /admin/orders/TV-1001/note')[0]!.body).toEqual({ note: 'Appeler après 18 h' })
    expect(wrapper.text()).toContain('Note enregistrée.')
  })

  it('calls the customer from the phone bar', async () => {
    await open()
    const bar = wrapper.get('.order__phone-bar')
    expect(bar.get('a').attributes('href')).toBe('tel:+21622345678')
    expect(bar.get('a').text()).toBe('Appeler')
    expect(bar.findAll('button').map((one) => one.text())).toEqual(['Confirmer la commande'])
    expect(wrapper.get('a.order__call').attributes('href')).toBe('tel:+21622345678')
  })
})
