import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BagPanel from '~/components/bag/BagPanel.vue'
import SiteHeader from '~/components/SiteHeader.vue'
import BagPage from '~/pages/sac.vue'
import { useBag } from '~/stores/bag'
import { bagLine, NOW, storeBag } from '../fixtures/bag'

const api = vi.hoisted(() => ({ answers: new Map<string, unknown>(), asked: [] as { method: string; path: string; body?: unknown; headers?: Record<string, string> }[] }))

mockNuxtImport('useStoreApi', () => () => ({
  get: async () => {
    throw new Error('not used')
  },
  send: async (method: string, path: string, body?: unknown, headers?: Record<string, string>) => {
    api.asked.push({ method, path, body, headers })
    const stored = api.answers.get(`${method} ${path}`)
    const answer = Array.isArray(stored) ? (stored.length > 1 ? stored.shift() : stored[0]) : stored
    if (answer instanceof Error || answer === undefined) throw answer ?? new Error(`no answer for ${method} ${path}`)
    return structuredClone(answer)
  },
}))

const SECRET = 'A'.repeat(43)
/** Node 26's own `localStorage` hides the test browser's: the tests keep the bag's secret in memory. */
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
async function panel(route = '/fr/') {
  const wrapper = await mountSuspended(BagPanel, { route, attachTo: document.body })
  mounted.push(wrapper)
  return wrapper
}
const settle = async () => {
  for (let turn = 0; turn < 5; turn += 1) await flushPromises()
}
const asked = (method: string, path: string) => api.asked.filter((call) => call.method === method && call.path === path)

beforeEach(() => {
  api.answers.clear()
  api.asked.length = 0
  vi.stubGlobal('localStorage', memoryStorage())
  localStorage.setItem('tunivibe-bag', SECRET)
  useBag().$patch({ bag: null, open: false, down: false, message: null })
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the bag panel', () => {
  it('shows its lines, with their quantity controls', async () => {
    api.answers.set('GET /store/bag', storeBag([bagLine(), bagLine({ id: '22222222-2222-4222-8222-222222222222', name: 'Hoodie Sable', line: null, colour: { key: 'camel', nameFr: 'Camel', nameEn: 'Camel' }, size: 'l', quantity: 2, max: 2, priceMillimes: 89_500 })]))
    const wrapper = await panel()
    await useBag().openPanel()
    await settle()
    const dialog = wrapper.get('dialog.bag-panel')
    expect(dialog.attributes('open')).toBeDefined()
    expect(dialog.get('h2').text().replace(/\s+/g, ' ')).toBe('Ton sac 3 pièces')
    expect(asked('GET', '/store/bag')[0]?.headers).toEqual({ 'X-Bag': SECRET })
    const lines = dialog.findAll('.bag-line')
    expect(lines.map((line) => line.get('.bag-line__name').text())).toEqual(['Hoodie Nuit', 'Hoodie Sable'])
    expect(lines[0]!.text()).toContain('Noir, taille M')
    expect(lines[0]!.text()).toContain('Ma phrase à moi')
    expect(lines[0]!.get('.bag-line__name').attributes('href')).toBe('/fr/hoodie/hoodie-nuit?colour=noir')
    expect(lines[0]!.get('[role="group"]').attributes('aria-label')).toBe('Quantité de Hoodie Nuit')
    expect(lines[0]!.get('button[aria-label="Une de moins"]').attributes('disabled')).toBeDefined()
    expect(lines[1]!.get('button[aria-label="Une de plus"]').attributes('disabled')).toBeDefined()
    expect(lines[1]!.text()).toContain('179 TND')
    expect(dialog.get('.bag__subtotal').text()).toContain('278 TND')
    expect(dialog.text()).toContain("La livraison s'ajoute au moment de commander. Paiement à la livraison.")
  })

  it('changes a quantity, and removes a line', async () => {
    const line = bagLine()
    api.answers.set('GET /store/bag', storeBag([line]))
    api.answers.set(`PUT /store/bag/lines/${line.id}`, [storeBag([bagLine({ quantity: 2 })]), storeBag([])])
    const wrapper = await panel()
    await useBag().openPanel()
    await settle()
    await wrapper.get('button[aria-label="Une de plus"]').trigger('click')
    await settle()
    expect(asked('PUT', `/store/bag/lines/${line.id}`)[0]?.body).toEqual({ quantity: 2 })
    expect(wrapper.get('.bag-line output').text()).toBe('2')
    await wrapper.get('.bag-line__remove').trigger('click')
    await settle()
    expect(asked('PUT', `/store/bag/lines/${line.id}`)[1]?.body).toEqual({ quantity: 0 })
    expect(wrapper.text()).toContain('Ton sac est vide.')
  })

  it('reads the bag again when a change gets no answer, since the shop may have made it', async () => {
    const line = bagLine()
    api.answers.set('GET /store/bag', [storeBag([line]), storeBag([bagLine({ quantity: 2 })])])
    api.answers.set(`PUT /store/bag/lines/${line.id}`, new Error('timeout'))
    const wrapper = await panel()
    await useBag().openPanel()
    await settle()
    await wrapper.get('button[aria-label="Une de plus"]').trigger('click')
    await settle()
    expect(asked('GET', '/store/bag').length).toBeGreaterThan(1)
    expect(wrapper.get('.bag-line output').text()).toBe('2')
  })

  it("closes when a line's link opens a hoodie's page", async () => {
    api.answers.set('GET /store/bag', storeBag([bagLine()]))
    await panel('/fr/sac')
    await useBag().openPanel()
    await settle()
    await useRouter().push('/fr/homme')
    await vi.waitFor(() => expect(useBag().open).toBe(false))
  })

  it('counts down the hold, and says when it ends', async () => {
    vi.useFakeTimers({ now: Date.parse(NOW), toFake: ['Date', 'setInterval', 'clearInterval'] })
    api.answers.set('GET /store/bag', storeBag())
    const wrapper = await panel()
    await useBag().openPanel()
    await settle()
    expect(wrapper.get('.bag__hold').text()).toBe('Réservé pour toi encore 14:32')
    await vi.advanceTimersByTimeAsync((14 * 60 + 33) * 1000)
    expect(wrapper.get('.bag__hold').text()).toBe('Ta réservation est terminée.')
    expect(wrapper.get('.bag-line').text()).toContain('Plus réservé')
  })

  it('says what is no longer held, available or on sale', async () => {
    api.answers.set('GET /store/bag', storeBag([
      bagLine({ state: 'notHeld', holdable: false }),
      bagLine({ id: '22222222-2222-4222-8222-222222222222', state: 'unavailable', name: 'Hoodie Sable' }),
      { id: '33333333-3333-4333-8333-333333333333', quantity: 1, state: 'gone' },
    ], { heldUntil: null }))
    api.answers.set('POST /store/bag/hold', storeBag([bagLine({ state: 'notHeld', holdable: false })], { heldUntil: null }))
    const wrapper = await panel()
    await useBag().openPanel()
    await settle()
    // Opened after its hold ended: the bag is held again (here nothing can be)
    expect(asked('POST', '/store/bag/hold')).toHaveLength(1)
    api.answers.set('GET /store/bag', storeBag([
      bagLine({ state: 'notHeld', holdable: false }),
      bagLine({ id: '22222222-2222-4222-8222-222222222222', state: 'unavailable', name: 'Hoodie Sable' }),
      { id: '33333333-3333-4333-8333-333333333333', quantity: 1, state: 'gone' },
    ], { heldUntil: null }))
    await useBag().load()
    await settle()
    const lines = wrapper.findAll('.bag-line')
    expect(lines[0]!.text()).toContain('Plus réservé')
    expect(wrapper.text()).toContain('Tu peux encore commander les pièces disponibles.')
    expect(lines[1]!.text()).toContain('Plus disponible')
    expect(lines[2]!.text()).toContain("Ce hoodie n'est plus en vente.")
    expect(lines[2]!.find('.bag-line__name').exists()).toBe(false)
    expect(lines[2]!.find('.bag-line__remove').exists()).toBe(true)
  })

  it('shows the empty bag', async () => {
    localStorage.removeItem('tunivibe-bag')
    const wrapper = await panel()
    await useBag().openPanel()
    await settle()
    expect(wrapper.text()).toContain('Ton sac est vide.')
    expect(wrapper.text()).toContain("Les pièces que tu ajoutes s'affichent ici.")
    expect(wrapper.get('.bag__empty a').attributes('href')).toBe('/fr/nouveau-drop')
    // As in the design's empty bag: the title alone, no "0 pièce"
    expect(wrapper.find('.bag-panel__count').exists()).toBe(false)
    expect(api.asked).toHaveLength(0)
  })

  it('leads to the checkout on "Commander", closing the panel', async () => {
    api.answers.set('GET /store/bag', storeBag())
    const wrapper = await panel()
    await useBag().openPanel()
    await settle()
    expect(wrapper.get('a.bag__order').attributes('href')).toBe('/fr/commande')
    await wrapper.get('a.bag__order').trigger('click')
    expect(useBag().open).toBe(false)
  })

  it('shows the last bag it knew when the shop does not answer', async () => {
    localStorage.setItem('tunivibe-bag-last', JSON.stringify(storeBag()))
    // The panel reads the bag when the page loads, then again when it opens: both fail
    api.answers.set('GET /store/bag', [new Error('timeout'), new Error('timeout'), storeBag()])
    const wrapper = await panel()
    await useBag().openPanel()
    await settle()
    expect(wrapper.text()).toContain("La boutique ne répond pas pour l'instant. Réessaie dans un moment.")
    expect(wrapper.findAll('.bag-line')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Ton sac est vide.')
    await wrapper.get('.bag__retry').trigger('click')
    await settle()
    expect(wrapper.text()).not.toContain('La boutique ne répond pas')
  })

  it('closes with Escape, and gives the focus back', async () => {
    api.answers.set('GET /store/bag', storeBag())
    const wrapper = await panel()
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    await useBag().openPanel(opener)
    await settle()
    await wrapper.get('dialog.bag-panel').trigger('keydown', { key: 'Escape' })
    expect(useBag().open).toBe(false)
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })

  it('speaks English', async () => {
    api.answers.set('GET /store/bag', storeBag())
    const wrapper = await panel('/en/')
    await useBag().openPanel()
    await settle()
    expect(wrapper.get('h2').text().replace(/\s+/g, ' ')).toBe('Your bag 1 piece')
    expect(wrapper.text()).toContain('Black, size M')
    expect(wrapper.get('.bag__order').text()).toBe('Checkout')
  })
})

describe('the header and the bag page', () => {
  it('counts the pieces on the bag icon, and opens the panel', async () => {
    api.answers.set('GET /store/bag', storeBag([bagLine({ quantity: 2 })]))
    await useBag().load()
    const header = await mountSuspended(SiteHeader, { route: '/fr/' })
    mounted.push(header)
    await settle()
    const icon = header.get('a.site-header__bag')
    expect(icon.attributes('href')).toBe('/fr/sac')
    expect(icon.attributes('aria-label')).toBe('Sac, 2 pièces')
    expect(icon.get('.site-header__count').text()).toBe('2')
    // The panel opens over the page the customer is on: the bag's page is only for a browser without JavaScript
    const router = useRouter()
    const push = vi.spyOn(router, 'push')
    const replace = vi.spyOn(router, 'replace')
    await icon.trigger('click')
    await settle()
    expect(useBag().open).toBe(true)
    expect(push).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('hides the count when the bag is empty', async () => {
    const header = await mountSuspended(SiteHeader, { route: '/fr/' })
    mounted.push(header)
    await settle()
    expect(header.get('a.site-header__bag').attributes('aria-label')).toBe('Sac')
    expect(header.find('.site-header__count').exists()).toBe(false)
  })

  it('shows the same bag on its page', async () => {
    api.answers.set('GET /store/bag', storeBag())
    const page = await mountSuspended(BagPage, { route: '/fr/sac' })
    mounted.push(page)
    await settle()
    expect(page.get('h1').text()).toBe('Ton sac')
    expect(page.findAll('.bag-line')).toHaveLength(1)
  })
})

