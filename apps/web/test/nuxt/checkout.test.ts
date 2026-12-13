import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BagContents from '~/components/bag/BagContents.vue'
import CheckoutLayout from '~/layouts/checkout.vue'
import CheckoutPage from '~/pages/commande/index.vue'
import { useBag } from '~/stores/bag'
import { bagLine, storeBag } from '../fixtures/bag'
import { delivery, placed } from '../fixtures/order'

const api = vi.hoisted(() => ({
  answers: new Map<string, unknown>(),
  asked: [] as { method: string; path: string; body?: { key?: string; totalMillimes?: number; [field: string]: unknown } }[],
}))
const answer = async (key: string) => {
  const stored = api.answers.get(key)
  let found = Array.isArray(stored) ? (stored.length > 1 ? stored.shift() : stored[0]) : stored
  if (typeof found === 'function') found = await (found as () => Promise<unknown>)()
  if (found instanceof Error || found === undefined) throw found ?? new Error(`no answer for ${key}`)
  return structuredClone(found)
}
mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string) => {
    api.asked.push({ method: 'GET', path })
    return answer(`GET ${path}`)
  },
  send: async (method: string, path: string, body?: never) => {
    api.asked.push({ method, path, body })
    return answer(`${method} ${path}`)
  },
}))

const refusal = (statusCode: number, data?: unknown) => Object.assign(new Error('refused'), { statusCode, data })
function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, String(value)),
  }
}
function later() {
  let give: (value: unknown) => void = () => {}
  const answer = () => new Promise<unknown>((resolve) => (give = resolve))
  return { answer, give: (value: unknown) => give(value) }
}

const mounted: { unmount(): void }[] = []
const settle = async () => {
  for (let turn = 0; turn < 6; turn += 1) await flushPromises()
}
async function page(route = '/fr/commande') {
  const wrapper = await mountSuspended(CheckoutPage, { route, attachTo: document.body })
  mounted.push(wrapper)
  await settle()
  return wrapper
}
type Page = Awaited<ReturnType<typeof page>>
const fill = async (wrapper: Page, fields: Record<string, string> = {}) => {
  const values = { email: 'ali@exemple.tn', phone: '22 345 678', first: 'Ali', last: 'Ben Salah', address: '12 rue de Marseille', city: 'Tunis', governorate: 'tunis', postal: '1000', ...fields }
  for (const [field, value] of Object.entries(values)) await wrapper.get(`#checkout-${field}`).setValue(value)
}
const placeOrder = async (wrapper: Page) => {
  await wrapper.get('form.checkout__form').trigger('submit')
  await settle()
}
const orders = () => api.asked.filter((call) => call.method === 'POST' && call.path === '/store/orders')

beforeEach(() => {
  api.answers.clear()
  api.asked.length = 0
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubGlobal('sessionStorage', memoryStorage())
  localStorage.setItem('tunivibe-bag', 'A'.repeat(43))
  useBag().$patch({ bag: null, open: false, down: false, message: null })
  api.answers.set('GET /store/bag', storeBag())
  api.answers.set('POST /store/bag/hold', storeBag())
  api.answers.set('GET /store/delivery', delivery())
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.unstubAllGlobals()
})

describe('the checkout', () => {
  it('shows the bag, its countdown and the totals', async () => {
    const wrapper = await page()
    const summary = wrapper.get('.checkout-summary')
    expect(wrapper.get('h1').text()).toBe('Commande')
    expect(summary.text()).toContain('Hoodie Nuit')
    expect(summary.text()).toContain('Noir, taille M, quantité 1')
    expect(summary.get('.checkout-summary__hold').text()).toBe('Réservé pour toi encore 14:32')
    expect(summary.get('.checkout-summary__subtotal').text()).toContain('99 TND')
    expect(summary.get('.checkout-summary__delivery').text()).toContain('Choisis ton gouvernorat')
    expect(summary.get('.checkout-summary__total').text()).toContain('99 TND')
    expect(wrapper.get('.checkout__delivery').text()).toBe('Choisis ton gouvernorat pour voir la livraison.')
  })

  it('shows the delivery of the governorate chosen, or free from the amount', async () => {
    const wrapper = await page()
    await wrapper.get('#checkout-governorate').setValue('tunis')
    expect(wrapper.get('.checkout__delivery').text()).toContain('Toute la Tunisie')
    expect(wrapper.get('.checkout__delivery').text()).toContain('2 à 4 jours ouvrés')
    expect(wrapper.get('.checkout__delivery').text()).toContain('8 TND')
    expect(wrapper.get('.checkout-summary__total').text()).toContain('107 TND')

    api.answers.set('GET /store/delivery', delivery({ freeFromMillimes: 99_000 }))
    const free = await page()
    await free.get('#checkout-governorate').setValue('tunis')
    expect(free.get('.checkout__delivery').text()).toContain('Offerte')
    expect(free.get('.checkout-summary__delivery').text()).toContain('Offerte')
    expect(free.get('.checkout-summary__total').text()).toContain('99 TND')
  })

  it("says it doesn't deliver to a governorate without a priced area, and places nothing", async () => {
    api.answers.set('GET /store/delivery', delivery({ governorates: {} }))
    const wrapper = await page()
    await fill(wrapper, { governorate: 'sfax' })
    expect(wrapper.get('.checkout__delivery').text()).toBe('On ne livre pas encore dans ce gouvernorat.')
    await placeOrder(wrapper)
    expect(orders()).toHaveLength(0)
  })

  it('marks the missing fields and places nothing', async () => {
    const wrapper = await page()
    await wrapper.get('#checkout-email').setValue('ali')
    await placeOrder(wrapper)
    const box = wrapper.get('.checkout__problems')
    expect(box.text()).toContain("Ta commande n'a pas été passée.")
    expect(box.text()).toContain('Corrige les 7 champs marqués ci-dessous, puis passe-la à nouveau.')
    expect(document.activeElement).toBe(box.element)
    expect(wrapper.get('#checkout-email-error').text()).toBe('Indique une adresse e-mail comme nom@exemple.com.')
    expect(wrapper.get('#checkout-phone-error').text()).toBe('Indique ton numéro de téléphone.')
    expect(wrapper.get('#checkout-governorate-error').text()).toBe('Choisis ton gouvernorat.')
    expect(wrapper.get('#checkout-email').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('#checkout-email').attributes('aria-describedby')).toContain('checkout-email-error')
    expect(wrapper.find('#checkout-postal-error').exists()).toBe(false)
    await fill(wrapper, { phone: '1234' })
    await placeOrder(wrapper)
    expect(wrapper.get('.checkout__problems').text()).toContain('Corrige le champ marqué ci-dessous, puis passe-la à nouveau.')
    expect(wrapper.get('#checkout-phone-error').text()).toBe('Indique un numéro tunisien à 8 chiffres.')
    expect(orders()).toHaveLength(0)
  })

  it('uses the phone and e-mail keyboards and autocomplete', async () => {
    const wrapper = await page()
    expect(wrapper.get('#checkout-email').attributes()).toMatchObject({ type: 'email', autocomplete: 'email' })
    expect(wrapper.get('#checkout-phone').attributes()).toMatchObject({ type: 'tel', autocomplete: 'tel' })
    expect(wrapper.get('#checkout-first').attributes('autocomplete')).toBe('given-name')
    expect(wrapper.get('#checkout-last').attributes('autocomplete')).toBe('family-name')
    expect(wrapper.get('#checkout-address').attributes('autocomplete')).toBe('street-address')
    expect(wrapper.get('#checkout-city').attributes('autocomplete')).toBe('address-level2')
    expect(wrapper.get('#checkout-governorate').attributes('autocomplete')).toBe('address-level1')
    expect(wrapper.get('#checkout-postal').attributes()).toMatchObject({ autocomplete: 'postal-code', inputmode: 'numeric' })
  })

  it('places the order with the total shown, and opens order received', async () => {
    api.answers.set('POST /store/orders', placed())
    const wrapper = await page()
    await fill(wrapper)
    await placeOrder(wrapper)
    expect(orders()[0]!.body).toEqual({
      key: expect.stringMatching(/^[0-9a-f-]{36}$/),
      locale: 'fr',
      email: 'ali@exemple.tn',
      phone: '22 345 678',
      firstName: 'Ali',
      lastName: 'Ben Salah',
      address: '12 rue de Marseille',
      city: 'Tunis',
      governorate: 'tunis',
      postalCode: '1000',
      totalMillimes: 107_000,
    })
    await vi.waitFor(() => expect(useRouter().currentRoute.value.fullPath).toBe('/fr/commande/merci?commande=TV-1001'))
    expect(JSON.parse(sessionStorage.getItem('tunivibe-order')!)).toMatchObject({ number: 'TV-1001' })
    expect(sessionStorage.getItem('tunivibe-checkout')).toBeNull()
    expect(useBag().count).toBe(0)
  })

  it('places one order for a double press', async () => {
    const slow = later()
    api.answers.set('POST /store/orders', slow.answer)
    const wrapper = await page()
    await fill(wrapper)
    await wrapper.get('form.checkout__form').trigger('submit')
    await wrapper.get('form.checkout__form').trigger('submit')
    slow.give(placed())
    await settle()
    expect(orders()).toHaveLength(1)
  })

  it('retries with the same key after no answer', async () => {
    api.answers.set('POST /store/orders', [new Error('timeout'), placed()])
    const wrapper = await page()
    await fill(wrapper)
    await placeOrder(wrapper)
    expect(wrapper.get('.checkout__refusal').text()).toBe("La boutique ne répond pas pour l'instant. Réessaie dans un moment.")
    await placeOrder(wrapper)
    expect(orders()).toHaveLength(2)
    expect(orders()[1]!.body!.key).toBe(orders()[0]!.body!.key)
  })

  it('shows the bag again when it changed', async () => {
    api.answers.set('POST /store/orders', refusal(409, { reason: 'bagChanged', bag: storeBag([bagLine({ state: 'unavailable', max: 0 })]) }))
    const wrapper = await page()
    await fill(wrapper)
    await placeOrder(wrapper)
    expect(wrapper.get('.checkout__refusal').text()).toContain('Retire de ton sac les pièces plus disponibles pour passer ta commande.')
    expect(wrapper.get('.checkout-summary').text()).toContain('Plus disponible')
    // Nothing to send until the piece is removed
    await placeOrder(wrapper)
    expect(orders()).toHaveLength(1)
  })

  it('says the bag changed, and sends a new key, when its pieces are still there', async () => {
    api.answers.set('POST /store/orders', [refusal(409, { reason: 'bagChanged', bag: storeBag([bagLine({ state: 'notHeld' })]) }), placed()])
    const wrapper = await page()
    await fill(wrapper)
    await placeOrder(wrapper)
    expect(wrapper.get('.checkout__refusal').text()).toBe('Ton sac a changé : vérifie ta commande avant de la passer.')
    await placeOrder(wrapper)
    expect(orders()[1]!.body!.key).not.toBe(orders()[0]!.body!.key)
  })

  it('asks to remove the pieces no longer available, and places nothing', async () => {
    const mixed = storeBag([bagLine(), bagLine({ id: '22222222-2222-4222-8222-222222222222', state: 'unavailable', max: 0 })])
    api.answers.set('GET /store/bag', mixed)
    api.answers.set('POST /store/bag/hold', mixed)
    const wrapper = await page()
    await fill(wrapper)
    await placeOrder(wrapper)
    expect(orders()).toHaveLength(0)
    expect(wrapper.get('.checkout__refusal').text()).toContain('Retire de ton sac les pièces plus disponibles pour passer ta commande.')
    expect(wrapper.get('.checkout__refusal a').attributes('href')).toBe('/fr/sac')
  })

  it('reads the delivery again when the total changed, so the next try sends the right total', async () => {
    api.answers.set('GET /store/delivery', [delivery(), delivery({ governorates: { tunis: { area: 'Toute la Tunisie', daysFrom: 2, daysTo: 4, priceMillimes: 10_000 } } })])
    api.answers.set('POST /store/orders', [refusal(409, { reason: 'totalChanged', subtotalMillimes: 99_000, deliveryMillimes: 10_000, totalMillimes: 109_000 }), placed()])
    const wrapper = await page()
    await fill(wrapper)
    await placeOrder(wrapper)
    expect(wrapper.get('.checkout-summary__total').text()).toContain('109 TND')
    await placeOrder(wrapper)
    expect(orders()[1]!.body!.totalMillimes).toBe(109_000)
  })

  it("doesn't say it can't deliver when the delivery didn't load, and loads it again to place the order", async () => {
    api.answers.set('GET /store/delivery', [new Error('down'), delivery()])
    api.answers.set('POST /store/orders', placed())
    const wrapper = await page()
    await fill(wrapper)
    expect(wrapper.text()).not.toContain('On ne livre pas encore dans ce gouvernorat.')
    expect(wrapper.get('.checkout__delivery').text()).toBe("La boutique ne répond pas pour l'instant. Réessaie dans un moment.")
    expect(wrapper.get('.checkout-summary__delivery').text()).toBe('Livraison—')
    await placeOrder(wrapper)
    expect(orders()).toHaveLength(1)
    expect(orders()[0]!.body!.totalMillimes).toBe(107_000)
  })

  it('shows the new total when it changed', async () => {
    api.answers.set('POST /store/orders', [refusal(409, { reason: 'totalChanged', subtotalMillimes: 105_000, deliveryMillimes: 8_000, totalMillimes: 113_000 }), placed()])
    api.answers.set('GET /store/bag', [storeBag(), storeBag([bagLine({ priceMillimes: 105_000 })])])
    const wrapper = await page()
    await fill(wrapper)
    await placeOrder(wrapper)
    expect(wrapper.get('.checkout__refusal').text()).toBe('Le total a changé : vérifie-le avant de passer ta commande.')
    expect(wrapper.get('.checkout-summary__total').text()).toContain('113 TND')
    await placeOrder(wrapper)
    expect(orders()[1]!.body!.totalMillimes).toBe(113_000)
  })

  it('says too many tries', async () => {
    api.answers.set('POST /store/orders', refusal(429))
    const wrapper = await page()
    await fill(wrapper)
    await placeOrder(wrapper)
    expect(wrapper.get('.checkout__refusal').text()).toBe('Trop de commandes depuis cette connexion. Réessaie dans quelques minutes.')
  })

  it('keeps the fields when the page reloads', async () => {
    const first = await page()
    await fill(first, { city: 'Ariana' })
    first.unmount()
    mounted.splice(mounted.indexOf(first), 1)
    const again = await page()
    expect((again.get('#checkout-city').element as HTMLInputElement).value).toBe('Ariana')
    expect((again.get('#checkout-governorate').element as HTMLSelectElement).value).toBe('tunis')
  })

  it('shows the empty bag', async () => {
    api.answers.set('GET /store/bag', storeBag([]))
    const wrapper = await page()
    expect(wrapper.text()).toContain('Ton sac est vide.')
    expect(wrapper.find('form.checkout__form').exists()).toBe(false)
  })

  it('speaks English', async () => {
    const wrapper = await page('/en/checkout')
    expect(wrapper.get('h1').text()).toBe('Checkout')
    expect(wrapper.get('.checkout-summary').text()).toContain('Black, size M, quantity 1')
    expect(wrapper.get('#checkout-governorate').text()).toContain('Kef')
  })
})

describe('the checkout frame', () => {
  it('has no band, menu or bag panel: back to the bag, the logo and a slim footer', async () => {
    const wrapper = await mountSuspended(CheckoutLayout, { route: '/fr/commande', slots: { default: () => 'page' } })
    mounted.push(wrapper)
    expect(wrapper.find('.drop-band').exists()).toBe(false)
    expect(wrapper.find('nav').exists()).toBe(false)
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(wrapper.get('a.checkout-frame__back').attributes('href')).toBe('/fr/sac')
    expect(wrapper.get('a.checkout-frame__back').text()).toBe('Retour au sac')
    expect(wrapper.get('a.checkout-frame__logo').attributes('href')).toBe('/fr')
    const links = wrapper.findAll('footer a').map((link) => [link.text(), link.attributes('href')])
    expect(links).toEqual([
      ['Conditions générales de vente', '/fr/conditions-de-vente'],
      ['Confidentialité', '/fr/confidentialite'],
    ])
  })

  it("leads from the bag's Commander", async () => {
    useBag().$patch({ bag: storeBag() })
    const wrapper = await mountSuspended(BagContents, { route: '/fr/', props: { inPanel: true } })
    mounted.push(wrapper)
    expect(wrapper.get('a.bag__order').attributes('href')).toBe('/fr/commande')
    expect(wrapper.get('a.bag__order').text()).toBe('Commander')
  })
})
