import type { OrderSlip } from '@tunivibe/schemas'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedInPinia } from '@/test-utils/session'

const slip = (overrides: Partial<OrderSlip> = {}): OrderSlip => ({
  number: 'TV-1001',
  placedAt: '2026-12-13T13:05:00.000Z',
  shop: { email: 'contact@tuni-vibe.com', phone: '71234567' },
  recipient: { firstName: 'Ali', lastName: 'Ben Salah', phone: '22345678', address: '12 rue de Marseille', city: 'Tunis', governorate: 'tunis', postalCode: '1000' },
  lines: [{ name: 'Hoodie Nuit', line: null, colourNameFr: 'Noir', colourNameEn: 'Black', size: 'm', quantity: 2, priceMillimes: 89_000 }],
  toCollectMillimes: 186_000,
  deliveryCompany: null,
  trackingNumber: null,
  ...overrides,
})

describe('SlipsView', () => {
  let wrapper: VueWrapper
  let answer: () => Response
  const fetch = vi.fn<(url: string) => Promise<Response>>(async () => answer())
  const print = vi.fn<() => void>()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetch)
    vi.stubGlobal('print', print)
  })
  afterEach(() => {
    wrapper.unmount()
    fetch.mockClear()
    print.mockClear()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function open(slips: OrderSlip[]) {
    answer = () => json(200, slips)
    ;({ wrapper } = await mountAt('/commandes/bons?numeros=TV-1001,TV-1002', signedInPinia()))
    await vi.waitFor(() => expect(wrapper.find('.slips').exists()).toBe(true))
    await flushPromises()
  }

  it('prints one slip per order, with the amount to collect', async () => {
    await open([slip(), slip({ number: 'TV-1002', deliveryCompany: 'Intigo', trackingNumber: 'AB12' })])
    expect(new URL(fetch.mock.calls[0]![0]).pathname + new URL(fetch.mock.calls[0]![0]).search).toBe('/api/admin/orders/slips?numbers=TV-1001,TV-1002')
    const slips = wrapper.findAll('.slip')
    expect(slips).toHaveLength(2)
    const first = slips[0]!.text()
    for (const words of ['TUNIVIBE', 'contact@tuni-vibe.com', '71 234 567', 'Bon de livraison', 'Commande TV-1001 du 13/12/2026', 'Destinataire', 'Ali Ben Salah', '22 345 678', '12 rue de Marseille', 'Tunis, Tunis 1000', 'Hoodie Nuit', 'Noir, taille M', '2', 'Montant à encaisser : 186 TND']) {
      expect(first).toContain(words)
    }
    expect(slips[1]!.text()).toContain('Intigo')
    expect(slips[1]!.text()).toContain('AB12')
    expect(print).toHaveBeenCalledTimes(1)
  })

  it('shows the customer text as typed', async () => {
    await open([slip({ recipient: { ...slip().recipient, address: 'نهج <b>ابن خلدون</b>' } })])
    expect(wrapper.get('.slip').text()).toContain('نهج <b>ابن خلدون</b>')
    expect(wrapper.find('.slip b').exists()).toBe(false)
  })
})
