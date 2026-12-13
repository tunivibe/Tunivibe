import type { OrderList, OrderListItem } from '@tunivibe/schemas'
import { flushPromises, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedInPinia } from '@/test-utils/session'

const item = (overrides: Partial<OrderListItem> = {}): OrderListItem => ({
  number: 'TV-1002',
  placedAt: '2026-12-13T13:05:00.000Z',
  customer: 'Ali Ben Salah',
  phone: '22345678',
  city: 'Tunis',
  pieces: 2,
  payment: 'cashOnDelivery',
  status: 'toConfirm',
  totalMillimes: 186_000,
  noAnswers: 0,
  refused: 0,
  ...overrides,
})
const counts = (overrides: Partial<OrderList['counts']> = {}): OrderList['counts'] => ({
  all: 4, toConfirm: 2, beingPrepared: 1, onItsWay: 0, delivered: 1, returned: 0, cancelled: 0, ...overrides,
})
const listOf = (items: OrderListItem[], rest: Partial<OrderList> = {}): OrderList => ({ items, total: items.length, page: 1, pages: 1, counts: counts(), ...rest })

describe('OrdersView', () => {
  let wrapper: VueWrapper
  let router: Router
  let answer: (url: URL, init?: RequestInit) => Response | Promise<Response>
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => answer(new URL(url), init))
  const lists = () => fetch.mock.calls.map(([url]) => new URL(url)).filter((url) => url.pathname === '/api/admin/orders')

  beforeEach(() => {
    vi.stubGlobal('fetch', fetch)
    answer = () => json(200, listOf([item(), item({ number: 'TV-1001', customer: 'Sami Trabelsi', city: 'Sfax', noAnswers: 2, refused: 1 })]))
  })
  afterEach(() => {
    wrapper.unmount()
    fetch.mockClear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  async function open(path = '/commandes') {
    ;({ wrapper, router } = await mountAt(path, signedInPinia()))
    await vi.waitFor(() => expect(lists().length).toBeGreaterThan(0))
    await flushPromises()
  }
  const button = (text: string, within: Pick<DOMWrapper<Element>, 'findAll'> = wrapper as Pick<DOMWrapper<Element>, 'findAll'>) =>
    within.findAll('button').find((one) => one.text() === text || one.attributes('aria-label') === text)
  const rows = () => wrapper.findAll('tbody tr')
  const tick = async (number: string) => {
    await wrapper.get(`input[aria-label="Choisir la commande ${number}"]`).setValue(true)
  }

  it('opens on the orders to confirm, with the counts', async () => {
    await open()
    expect(wrapper.get('h1').text()).toBe('Commandes')
    expect(lists()[0]!.searchParams.get('status')).toBe('toConfirm')
    const tabs = wrapper.findAll('.orders__tab').map((tab) => tab.text().replace(/\s+/g, ' '))
    expect(tabs).toEqual(['Toutes 4', 'À confirmer 2', 'En préparation 1', 'En route 0', 'Livrées 1', 'Retournées 0', 'Annulées 0'])
    expect(wrapper.get('.orders__tab[aria-pressed="true"]').text()).toContain('À confirmer')
    const first = rows()[0]!.text()
    for (const text of ['TV-1002', 'Ali Ben Salah', '22 345 678', 'Tunis', '2 hoodies', 'Paiement à la livraison', 'À confirmer', '186 TND']) expect(first).toContain(text)
    expect(rows()[0]!.get('a').attributes('href')).toBe('/commandes/TV-1002')
  })

  it('searches, filters by period and pages, keeping the address', async () => {
    answer = (url) => json(200, listOf([item()], { total: 120, pages: 3, page: Number(url.searchParams.get('page') ?? 1) }))
    await open()
    await wrapper.get('.orders__tab:nth-child(1)').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ statut: 'toutes' })
    expect(lists().at(-1)!.searchParams.get('status')).toBe('all')
    await wrapper.get('select[aria-label="Période"]').setValue('7j')
    await flushPromises()
    expect(lists().at(-1)!.searchParams.get('period')).toBe('7d')
    vi.useFakeTimers()
    await wrapper.get('input[type="search"]').setValue('22 345 678')
    vi.advanceTimersByTime(400)
    vi.useRealTimers()
    await flushPromises()
    expect(lists().at(-1)!.searchParams.get('q')).toBe('22 345 678')
    expect(wrapper.text()).toContain('Commandes 1 à 50 sur 120')
    await button('Suivante')!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ statut: 'toutes', periode: '7j', q: '22 345 678', page: '2' })
    expect(lists().at(-1)!.searchParams.get('page')).toBe('2')
    expect(wrapper.text()).toContain('Commandes 51 à 100 sur 120')
  })

  it('marks unanswered calls and refused parcels', async () => {
    await open()
    expect(rows()[1]!.text()).toContain('2 appels sans réponse')
    expect(rows()[1]!.text()).toContain('1 colis refusé')
    expect(rows()[0]!.text()).not.toContain('sans réponse')
  })

  it('shows the empty list', async () => {
    answer = () => json(200, listOf([], { counts: counts({ all: 0, toConfirm: 0, beingPrepared: 0, delivered: 0 }) }))
    await open()
    expect(wrapper.text()).toContain('Pas encore de commandes.')
    expect(wrapper.text()).toContain('Quand un client commande, sa commande apparaît ici et tu reçois un e-mail. Les commandes payées à la livraison attendent que tu les confirmes.')
    expect(wrapper.find('a.orders__shop').exists()).toBe(true)
  })

  it('confirms several and says which one changed', async () => {
    const confirms: string[] = []
    answer = (url, init) => {
      if (init?.method === 'POST') {
        confirms.push(url.pathname)
        return url.pathname.includes('TV-1001') ? json(409, { reason: 'changed' }) : json(200, {})
      }
      return json(200, listOf([item(), item({ number: 'TV-1001' })]))
    }
    await open()
    await tick('TV-1002')
    await tick('TV-1001')
    expect(wrapper.get('.orders__selection').text()).toContain('2 commandes sélectionnées')
    await button('Confirmer les 2')!.trigger('click')
    await flushPromises()
    expect(confirms).toEqual(['/api/admin/orders/TV-1002/confirm', '/api/admin/orders/TV-1001/confirm'])
    expect(JSON.parse(String(fetch.mock.calls.find(([, init]) => init?.method === 'POST')![1]!.body))).toEqual({ from: 'toConfirm' })
    expect(wrapper.text()).toContain('1 commande confirmée.')
    expect(wrapper.text()).toContain("TV-1001 n'a pas pu être confirmée : elle a changé.")
    expect(lists().length).toBeGreaterThan(1)
  })

  it('offers to confirm only orders to confirm', async () => {
    answer = () => json(200, listOf([item(), item({ number: 'TV-1001', status: 'delivered' })]))
    await open('/commandes?statut=toutes')
    await tick('TV-1002')
    await tick('TV-1001')
    expect(button('Confirmer les 2')).toBeUndefined()
    expect(button('Imprimer les bons de livraison')).toBeDefined()
    await button('Effacer la sélection')!.trigger('click')
    expect(wrapper.find('.orders__selection').exists()).toBe(false)
  })

  it('opens the slips of the orders ticked', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null)
    await open()
    await tick('TV-1002')
    await tick('TV-1001')
    await button('Imprimer les bons de livraison')!.trigger('click')
    expect(opened).toHaveBeenCalledWith('/commandes/bons?numeros=TV-1002,TV-1001', '_blank')
  })

  it('exports what the list shows, as a file French Excel reads', async () => {
    const files: Blob[] = []
    vi.stubGlobal('URL', Object.assign(globalThis.URL, { createObjectURL: (blob: Blob) => (files.push(blob), 'blob:x'), revokeObjectURL: () => undefined }))
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    answer = (url) => (url.pathname.endsWith('/export') ? new Response('Commande;Date\r\n', { status: 200, headers: { 'content-type': 'text/csv' } }) : json(200, listOf([item()])))
    await open('/commandes?statut=livrees&periode=30j')
    expect(button('Exporter')!.find('svg').exists()).toBe(true)
    await button('Exporter')!.trigger('click')
    await flushPromises()
    const asked = fetch.mock.calls.map(([url]) => new URL(url)).find((url) => url.pathname.endsWith('/export'))!
    expect(Object.fromEntries(asked.searchParams)).toEqual({ status: 'delivered', period: '30d' })
    // Reading it as text would drop the mark again: the file's first bytes are the UTF-8 mark
    const bytes = new Uint8Array(await files[0]!.arrayBuffer())
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder().decode(bytes.slice(3))).toBe('Commande;Date\r\n')
    expect(clicked).toHaveBeenCalled()
  })

  it('shows cards on a phone', async () => {
    await open()
    const cards = wrapper.findAll('.orders__card')
    expect(cards).toHaveLength(2)
    expect(cards[0]!.text()).toContain('TV-1002')
    expect(cards[0]!.text()).toContain('Ali Ben Salah, Tunis')
    expect(cards[0]!.text()).toContain('Paiement à la livraison')
    expect(cards[0]!.get('a').attributes('href')).toBe('/commandes/TV-1002')
  })
})
