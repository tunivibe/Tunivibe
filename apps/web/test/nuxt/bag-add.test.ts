import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HoodieCard from '~/components/HoodieCard.vue'
import HoodiePage from '~/pages/hoodie/[slug].vue'
import { useBag } from '~/stores/bag'
import { bagLine, storeBag } from '../fixtures/bag'
import { card } from '../fixtures/home'
import { hoodieColour, hoodieDetail, hoodiePage } from '../fixtures/hoodie'

const api = vi.hoisted(() => ({
  answers: new Map<string, unknown>(),
  asked: [] as { method: string; path: string; body?: unknown; headers?: Record<string, string> }[],
}))
const answer = async (key: string) => {
  const stored = api.answers.get(key)
  let found = Array.isArray(stored) ? (stored.length > 1 ? stored.shift() : stored[0]) : stored
  // A function is a slow answer: the test decides when it comes
  if (typeof found === 'function') found = await (found as () => Promise<unknown>)()
  if (found instanceof Error || found === undefined) throw found ?? new Error(`no answer for ${key}`)
  return structuredClone(found)
}
/** An answer that comes when the test says so. */
function later() {
  let give: (value: unknown) => void = () => {}
  const answer = () => new Promise<unknown>((resolve) => (give = resolve))
  return { answer, give: (value: unknown) => give(value) }
}
mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string) => {
    api.asked.push({ method: 'GET', path })
    return answer(`GET ${path}`)
  },
  send: async (method: string, path: string, body?: unknown, headers?: Record<string, string>) => {
    api.asked.push({ method, path, body, headers })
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
/** The page's button scrolling above the screen: the phone's bar appears */
const observed: { callback?: IntersectionObserverCallback } = {}
const scrollPastButton = () =>
  observed.callback?.([{ isIntersecting: false, boundingClientRect: { top: -10 } } as IntersectionObserverEntry], {} as IntersectionObserver)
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
    constructor(callback: IntersectionObserverCallback) {
      observed.callback = callback
    }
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

  it('adds one piece for a double press', async () => {
    const slow = later()
    api.answers.set('POST /store/bag/lines', slow.answer)
    api.answers.set('GET /store/bag', storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    await wrapper.get('.hoodie-choice__add').trigger('click')
    await wrapper.get('.hoodie-choice__add').trigger('click')
    slow.give(storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    await settle()
    expect(adds()).toHaveLength(1)
    expect(useBag().open).toBe(true)
  })

  it('reads the bag again when an add gets no answer, since the shop may have kept it', async () => {
    api.answers.set('POST /store/bag/lines', new Error('timeout'))
    api.answers.set('GET /store/bag', storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    await wrapper.get('.hoodie-choice__add').trigger('click')
    await settle()
    expect(api.asked.some((call) => call.method === 'GET' && call.path === '/store/bag')).toBe(true)
    expect(useBag().count).toBe(1)
  })

  it('keeps the bag for the page when the browser refuses its storage', async () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Access denied', 'SecurityError')
      },
    })
    api.answers.set('POST /store/bag/lines', storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    api.answers.set('GET /store/bag', storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    await wrapper.get('.hoodie-choice__add').trigger('click')
    await settle()
    await useBag().load()
    const secrets = api.asked.filter((call) => call.path.startsWith('/store/bag')).map((call) => call.headers?.['X-Bag'])
    expect(secrets[0]).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(new Set(secrets).size).toBe(1)
    expect(useBag().count).toBe(1)
  })

  it("says why a piece could not be added from the phone's bar, where it was pressed", async () => {
    api.answers.set('POST /store/bag/lines', refusal(409, { reason: 'sizeLimit' }))
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    scrollPastButton()
    await nextTick()
    await wrapper.get('.hoodie-bar__add').trigger('click')
    await settle()
    expect(adds()).toHaveLength(1)
    expect(wrapper.get('.hoodie-bar__problem').text()).toBe('3 pièces maximum par taille.')
  })

  it("adds from the phone's bar, and opens the bag", async () => {
    api.answers.set('POST /store/bag/lines', storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    api.answers.set('GET /store/bag', storeBag([bagLine({ slug: 'sweat-noir', size: 'l' })]))
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    scrollPastButton()
    await nextTick()
    await wrapper.get('.hoodie-bar__add').trigger('click')
    await settle()
    expect(adds()[0]?.body).toEqual({ slug: 'sweat-noir', colour: 'noir', size: 'l' })
    expect(useBag().open).toBe(true)
    expect(wrapper.find('.hoodie-bar__problem').exists()).toBe(false)
  })

  it('crosses out the size it tried, though another was chosen meanwhile', async () => {
    const slow = later()
    api.answers.set('POST /store/bag/lines', slow.answer)
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    await wrapper.get('.hoodie-choice__add').trigger('click')
    await size(wrapper, 'S').trigger('click')
    slow.give(refusal(409, { reason: 'taken' }))
    await settle()
    expect(size(wrapper, 'L').attributes('disabled')).toBeDefined()
    expect(size(wrapper, 'S').attributes('aria-pressed')).toBe('true')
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

  it('adds one piece for a double press on a size', async () => {
    const slow = later()
    api.answers.set('POST /store/bag/lines', slow.answer)
    api.answers.set('GET /store/bag', storeBag())
    const wrapper = await mountSuspended(HoodieCard, { props: { hoodie: card('Sweat Noir'), sizes, quickAdd: { colour: 'noir' } }, route: '/fr/homme' })
    mounted.push(wrapper)
    const button = wrapper.findAll('.card__quick button')[0]!
    await button.trigger('click')
    await button.trigger('click')
    slow.give(storeBag())
    await settle()
    expect(adds()).toHaveLength(1)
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
