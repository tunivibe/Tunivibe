import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import OrderReceived from '~/pages/commande/merci.vue'
import { placed } from '../fixtures/order'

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

const mounted: { unmount(): void }[] = []
async function page(route: string) {
  const wrapper = await mountSuspended(OrderReceived, { route })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.stubGlobal('sessionStorage', memoryStorage())
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.unstubAllGlobals()
})

describe('order received', () => {
  it('shows the order the browser kept', async () => {
    sessionStorage.setItem('tunivibe-order', JSON.stringify(placed()))
    const wrapper = await page('/fr/commande/merci?commande=TV-1001')
    const text = wrapper.text()
    expect(wrapper.get('h1').text()).toBe('Commande reçue')
    expect(text).toContain('Merci, Ali. Ton numéro de commande est TV-1001. On a envoyé le détail à ali@exemple.tn.')
    expect(text).toContain('Et maintenant ?')
    expect(text).toContain("On t'appelle pour confirmer ta commande, puis on prépare ton colis.")
    expect(text).toContain('Livraison en 2 à 4 jours ouvrés.')
    expect(text).toContain('Tu paies 107 TND à la livraison.')
    expect(text).toContain('Hoodie Nuit')
    expect(text).toContain('Noir, taille M, quantité 1')
    expect(text).toContain('Ali Ben Salah, 12 rue de Marseille, Tunis, Tunis, 1000')
    expect(text).toContain('Paiement à la livraison')
    expect(wrapper.get('a.order-received__contact').attributes('href')).toBe('mailto:contact@tuni-vibe.com?subject=Commande%20TV-1001')
    expect(wrapper.get('a.order-received__continue').attributes('href')).toBe('/fr')
  })

  it('shows only the number elsewhere', async () => {
    sessionStorage.setItem('tunivibe-order', JSON.stringify(placed({ number: 'TV-1009' })))
    const wrapper = await page('/fr/commande/merci?commande=TV-1001')
    const text = wrapper.text()
    expect(text).toContain('Merci ! Ton numéro de commande est TV-1001.')
    expect(text).toContain("On t'appelle pour confirmer ta commande, puis on prépare ton colis.")
    expect(text).not.toContain('Ali')
    expect(text).not.toContain('Hoodie Nuit')
    expect(text).not.toContain('Livraison en')
  })

  it('speaks English', async () => {
    sessionStorage.setItem('tunivibe-order', JSON.stringify(placed()))
    const wrapper = await page('/en/checkout/thanks?order=TV-1001')
    expect(wrapper.get('h1').text()).toBe('Order received')
    expect(wrapper.text()).toContain('Thank you, Ali. Your order number is TV-1001. We sent the details to ali@exemple.tn.')
    expect(wrapper.text()).toContain('Black, size M, quantity 1')
    expect(wrapper.text()).toContain('You pay 107 TND when the parcel arrives.')
  })
})
