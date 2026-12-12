import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HoodieCard from '~/components/HoodieCard.vue'
import HoodiePage from '~/pages/hoodie/[slug].vue'
import { useBag } from '~/stores/bag'
import { bagLine, storeBag } from '../fixtures/bag'
import { card } from '../fixtures/home'
import { hoodieColour, hoodieDetail, hoodiePage } from '../fixtures/hoodie'

const api = vi.hoisted(() => ({ answers: new Map<string, unknown>(), asked: [] as { method: string; path: string; body?: unknown }[] }))
const answer = async (key: string) => {
  const stored = api.answers.get(key)
  const found = Array.isArray(stored) ? (stored.length > 1 ? stored.shift() : stored[0]) : stored
  if (found instanceof Error || found === undefined) throw found ?? new Error(`no answer for ${key}`)
  return structuredClone(found)
}
mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string) => {
    api.asked.push({ method: 'GET', path })
    return answer(`GET ${path}`)
  },
  send: async (method: string, path: string, body?: unknown) => {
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

const mounted: { unmount(): void }[] = []
const settle = async () => {
  for (let turn = 0; turn < 5; turn += 1) await flushPromises()
}
async function page(route = '/fr/hoodie/sweat-noir') {
  const wrapper = await mountSuspended(HoodiePage, { route })
  mounted.push(wrapper)
  await vi.waitFor(() => expect(useRouter().currentRoute.value.fullPath).toBe(route))
  return wrapper
}
const size = (wrapper: Awaited<ReturnType<typeof page>>, letter: string) => wrapper.findAll('.hoodie-choice__size').find((button) => button.text() === letter)!
const adds = () => api.asked.filter((call) => call.method === 'POST' && call.path === '/store/bag/lines')

beforeEach(() => {
  api.answers.clear()
  api.asked.length = 0
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  clearNuxtData('hoodie-sweat-noir')
  useBag().$patch({ bag: null, open: false, down: false, message: null })
  api.answers.set('GET /store/hoodies/sweat-noir', hoodiePage())
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.unstubAllGlobals()
})

describe('adding from the hoodie page', () => {
  it('adds the chosen size of the colour shown, and opens the bag', async () => {
    api.answers.set('POST /store/bag/lines', storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    api.answers.set('GET /store/bag', storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    await wrapper.get('.hoodie-choice__add').trigger('click')
    await settle()
    expect(adds()[0]?.body).toEqual({ slug: 'sweat-noir', colour: 'noir', size: 'l' })
    expect(useBag().open).toBe(true)
    expect(localStorage.getItem('tunivibe-bag')).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it.each([
    [refusal(409, { reason: 'taken' }), 'Cette taille vient d\'être prise.'],
    [refusal(409, { reason: 'taken', own: true }), 'Tu as déjà la dernière pièce de cette taille dans ton sac.'],
    [refusal(409, { reason: 'sizeLimit' }), '3 pièces maximum par taille.'],
    [refusal(409, { reason: 'bagLimit' }), '10 pièces maximum dans le sac.'],
    [refusal(429), 'Trop de demandes. Réessaie dans quelques minutes.'],
    [new Error('timeout'), "La boutique ne répond pas pour l'instant. Réessaie dans un moment."],
  ])('says why a piece could not be added (%#)', async (error, text) => {
    api.answers.set('POST /store/bag/lines', error)
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    await wrapper.get('.hoodie-choice__add').trigger('click')
    await settle()
    expect(wrapper.get('.hoodie-choice__ask').text()).toBe(text)
    expect(useBag().open).toBe(false)
  })

  it('crosses out a size just taken by someone else', async () => {
    api.answers.set('POST /store/bag/lines', refusal(409, { reason: 'taken' }))
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    await wrapper.get('.hoodie-choice__add').trigger('click')
    await settle()
    expect(size(wrapper, 'L').attributes('disabled')).toBeDefined()
    expect(wrapper.findAll('.hoodie-choice__size[aria-pressed="true"]')).toHaveLength(0)
  })

  it('never shows the customer a size they hold as sold out', async () => {
    // The server drew M sold out in black: this customer holds its last piece
    api.answers.set('GET /store/bag', storeBag([bagLine({ slug: 'sweat-noir', size: 'm', colour: { key: 'noir', nameFr: 'Noir', nameEn: 'Black' } })]))
    localStorage.setItem('tunivibe-bag', 'A'.repeat(43))
    await useBag().load()
    const wrapper = await page()
    expect(size(wrapper, 'M').attributes('disabled')).toBeUndefined()
    // Every size of a colour held by this customer: the button doesn't say "Épuisé"
    clearNuxtData('hoodie-sweat-noir')
    api.answers.set('GET /store/hoodies/sweat-noir', hoodiePage(hoodieDetail({ colours: [hoodieColour('noir', { m: false })] })))
    const held = await page()
    expect(held.get('.hoodie-choice__add').text()).toBe('Ajouter au sac')
  })
})

describe('the quick size buttons on cards', () => {
  const sizes = [
    { size: 's' as const, inStock: true },
    { size: 'm' as const, inStock: false },
    { size: 'l' as const, inStock: true },
  ]

  it('adds a size in stock straight to the bag, and opens it', async () => {
    api.answers.set('POST /store/bag/lines', storeBag())
    api.answers.set('GET /store/bag', storeBag())
    const wrapper = await mountSuspended(HoodieCard, { props: { hoodie: card('Sweat Noir'), sizes, quickAdd: { colour: 'noir' } }, route: '/fr/homme' })
    mounted.push(wrapper)
    const group = wrapper.get('.card__quick')
    expect(group.attributes('role')).toBe('group')
    expect(group.attributes('aria-label')).toBe('Ajout rapide : choisis une taille')
    const buttons = group.findAll('button')
    expect(buttons.map((button) => button.text())).toEqual(['S', 'L'])
    expect(buttons[1]!.attributes('aria-label')).toBe('Ajouter la taille L au sac')
    expect(wrapper.find('.card__quick button').element.closest('a')).toBeNull()
    await buttons[1]!.trigger('click')
    await settle()
    expect(adds()[0]?.body).toEqual({ slug: 'sweat-noir', colour: 'noir', size: 'l' })
    expect(useBag().open).toBe(true)
  })

  it('says why a size could not be added', async () => {
    api.answers.set('POST /store/bag/lines', refusal(409, { reason: 'taken' }))
    const wrapper = await mountSuspended(HoodieCard, { props: { hoodie: card('Sweat Noir'), sizes, quickAdd: { colour: 'noir' } }, route: '/fr/homme' })
    mounted.push(wrapper)
    await wrapper.findAll('.card__quick button')[0]!.trigger('click')
    await settle()
    expect(wrapper.get('.card__problem').text()).toBe("Cette taille vient d'être prise.")
  })

  it('has no quick add without it, as on the home page', async () => {
    const wrapper = await mountSuspended(HoodieCard, { props: { hoodie: card('Sweat Noir'), sizes }, route: '/fr/' })
    mounted.push(wrapper)
    expect(wrapper.find('.card__quick').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('speaks English', async () => {
    const wrapper = await mountSuspended(HoodieCard, { props: { hoodie: card('Sweat Noir'), sizes, quickAdd: { colour: 'noir' } }, route: '/en/men' })
    mounted.push(wrapper)
    expect(wrapper.get('.card__quick').attributes('aria-label')).toBe('Quick add: choose a size')
    expect(wrapper.get('.card__quick button').attributes('aria-label')).toBe('Add size S to the bag')
  })
})
