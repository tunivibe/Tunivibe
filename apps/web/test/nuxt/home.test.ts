import { mockNuxtImport, mountSuspended as mount } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { StoreHome, StoreNextDrop } from '@tunivibe/schemas'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HomeTop from '~/components/home/HomeTop.vue'
import IndexPage from '~/pages/index.vue'
import { card, emptyHome, homeWithDrop } from '../fixtures/home'

const api = vi.hoisted(() => ({ answers: new Map<string, unknown>(), asked: [] as { path: string; query?: Record<string, string> }[] }))

mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string, query?: Record<string, string>) => {
    api.asked.push({ path, query })
    const stored = api.answers.get(path)
    // A list gives its answers in turn, the last one again and again
    const answer = Array.isArray(stored) ? (stored.length > 1 ? stored.shift() : stored[0]) : stored
    if (answer instanceof Error || answer === undefined) throw answer ?? new Error(`no answer for ${path}`)
    return structuredClone(answer)
  },
}))

const mounted: { unmount(): void }[] = []
const mountSuspended: typeof mount = async (...args) => {
  const wrapper = await mount(...args)
  mounted.push(wrapper)
  return wrapper
}
const page = async (route = '/fr/') => mountSuspended(IndexPage, { route })

beforeEach(() => {
  api.answers.clear()
  api.asked.length = 0
  clearNuxtData('home')
  clearNuxtData('next-drop')
  for (const key of ['shown-drop', 'header-over', 'drop-zero', 'server-clock', 'rendered-at']) clearNuxtState(key)
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.useRealTimers()
})

describe('the first screen', () => {
  it('shows the first screen without a photo, with the first line on the disk', async () => {
    api.answers.set('/store/home', homeWithDrop())
    const home = await page()
    const top = home.get('section.top')
    expect(top.get('h1').text()).toBe('Le streetwear de Tunisie.')
    expect(top.text()).toContain('Des hoodies pour homme et femme.')
    expect(top.get('.top__cue').text()).toBe('Ma phrase à moi')
    expect(top.get('.top__cue').attributes('aria-hidden')).toBe('true')
    expect(top.find('img').exists()).toBe(false)
  })

  it('leaves the disk empty without a line, and has no button with nothing on sale', async () => {
    api.answers.set('/store/home', emptyHome())
    const top = (await page()).get('section.top')
    expect(top.find('.top__cue').exists()).toBe(false)
    expect(top.findAll('a').map((a) => a.text())).toEqual(['Notre histoire'])
  })

  it('names the button after the shown drop', async () => {
    api.answers.set('/store/home', homeWithDrop())
    const top = (await page()).get('section.top')
    const button = top.findAll('a').find((a) => a.text() === 'Voir le drop 001')
    expect(button?.attributes('href')).toMatch(/#drop$/)
  })

  it('says "Voir les hoodies" with hoodies but no drop', async () => {
    api.answers.set('/store/home', { ...emptyHome(), latest: [card('Seul')] })
    const top = (await page()).get('section.top')
    expect(top.findAll('a').map((a) => a.text())).toContain('Voir les hoodies')
  })

  it('uses the photo version once the brand gives one', async () => {
    const picture = (src: string) => ({ src, width: 1440, height: 900, alt: { fr: 'Une rue', en: 'A street' } })
    const top = await mountSuspended(HomeTop, {
      route: '/fr/',
      props: { media: { street: picture('/home/street.jpg'), person: picture('/home/person.webp') }, line: 'Ma phrase', shownName: null, hasHoodies: false },
    })
    const images = top.findAll('img')
    expect(images.map((img) => img.attributes('src'))).toEqual(['/home/street.jpg', '/home/person.webp'])
    expect(images[0]!.attributes('fetchpriority')).toBe('high')
    expect(top.find('.top__cue').exists()).toBe(false)
  })
})

describe('the drop', () => {
  it('shows the drop with its sentence, in English when there is one', async () => {
    api.answers.set('/store/home', homeWithDrop())
    const drop = (await page()).get('#drop')
    expect(drop.get('h2').text()).toBe('Drop 001')
    expect(drop.text()).toContain('Le premier drop.')
    expect(drop.findAll('a').find((a) => a.text() === 'Voir tout le drop')?.attributes('href')).toBe('/fr/nouveau-drop')

    api.answers.set('/store/home', homeWithDrop())
    clearNuxtData('home')
    expect((await page('/en/')).get('#drop').text()).toContain('The first drop.')
  })

  it('shows the French sentence on an English page without its own', async () => {
    const home = homeWithDrop()
    home.shown!.introEn = ''
    api.answers.set('/store/home', home)
    expect((await page('/en/')).get('#drop').text()).toContain('Le premier drop.')
  })

  it('shows each card', async () => {
    api.answers.set('/store/home', homeWithDrop())
    const cards = (await page()).get('#drop').findAll('li')
    expect(cards).toHaveLength(4)
    const [first, sold] = cards as [(typeof cards)[number], (typeof cards)[number]]
    expect(first.get('a').attributes('href')).toBe('/fr/hoodie/sweat-camel')
    expect(first.get('.tv-tape').text()).toBe('Ma phrase à moi')
    expect(first.text()).toContain('89,500 TND')
    expect(first.get('[role="img"]').attributes('aria-label')).toBe('Couleurs : noir, blanc')
    expect(first.findAll('img')).toHaveLength(2)
    expect(first.get('img').attributes('srcset')).toContain('480w')
    expect(sold.text()).toContain('Épuisé')
    expect(sold.find('.tv-tape').exists()).toBe(false)
  })

  it('writes prices and colours in English', async () => {
    api.answers.set('/store/home', homeWithDrop())
    const first = (await page('/en/')).get('#drop li')
    expect(first.text()).toContain('89.500 TND')
    expect(first.get('[role="img"]').attributes('aria-label')).toBe('Colours: black, white')
    expect(first.get('a').attributes('href')).toBe('/en/hoodie/sweat-camel')
  })

  it('shows Nouveautés without a drop', async () => {
    api.answers.set('/store/home', { ...emptyHome(), latest: [card('Seul'), card('Autre')] })
    const drop = (await page()).get('#drop')
    expect(drop.get('h2').text()).toBe('Nouveautés')
    expect(drop.text()).not.toContain('Voir tout le drop')
    expect(drop.findAll('li')).toHaveLength(2)
  })

  it('has no drop section with nothing on sale', async () => {
    api.answers.set('/store/home', emptyHome())
    expect((await page()).find('#drop').exists()).toBe(false)
  })

  it('tells the footer and the band which drop is shown', async () => {
    api.answers.set('/store/home', homeWithDrop())
    await page()
    expect(useState('shown-drop').value).toBe('Drop 001')
  })
})

describe('the rest of the page', () => {
  it('renders the page when the API is down', async () => {
    api.answers.set('/store/home', new Error('down'))
    const home = await page()
    expect(home.get('h1').text()).toBe('Le streetwear de Tunisie.')
    expect(home.text()).toContain('avec ou sans')
    expect(home.text()).toContain('Paiement à la livraison')
    expect(home.text()).toContain('Notre histoire')
    expect(home.find('#drop').exists()).toBe(false)
  })

  it('shows the sentence, Bon à savoir and Notre histoire', async () => {
    api.answers.set('/store/home', homeWithDrop())
    const home = await page()
    expect(home.get('.sentence h2').text().replace(/\s+/g, ' ')).toBe('Streetwear tunisien, avec ou sans mots.')
    expect(home.text()).toContain("Certains hoodies portent les mots de la rue et de la scène rap. D'autres n'en portent aucun.")
    const facts = home.get('ul.facts')
    expect(facts.attributes('aria-label')).toBe('Bon à savoir')
    expect(facts.text()).toContain('Tu paies quand ton colis arrive.')
    const story = home.get('#story')
    expect(story.findAll('a').find((a) => a.text() === 'Lire notre histoire')?.attributes('href')).toBe('/fr/notre-histoire')
  })

  it('asks for the close-up hoodie only when the brand has one', async () => {
    api.answers.set('/store/home', homeWithDrop())
    await page()
    expect(api.asked.find((call) => call.path === '/store/home')?.query).toBeUndefined()
  })
})

describe('the release, on the home page', () => {
  const RELEASE = '2026-12-18T17:00:00.000Z'
  const announced = (now: string): StoreNextDrop => ({ now, next: { name: 'Drop 002', introFr: '', introEn: '', releaseAt: RELEASE } })
  const withDrop = (name: string, now: string): StoreHome => {
    const home = homeWithDrop()
    home.now = now
    home.shown!.name = name
    home.next = name === 'Drop 001' ? announced(now).next : null
    return home
  }
  const asked = (path: string) => api.asked.filter((call) => call.path === path).length

  it('shows the new drop without reloading', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-18T16:59:58Z'), toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    api.answers.set('/store/next-drop', [announced('2026-12-18T16:59:58.000Z'), { now: RELEASE, next: null }])
    api.answers.set('/store/home', [withDrop('Drop 001', '2026-12-18T16:59:58.000Z'), withDrop('Drop 001', RELEASE), withDrop('Drop 002', RELEASE)])
    const home = await page()
    expect(home.get('#drop h2').text()).toBe('Drop 001')
    await vi.advanceTimersByTimeAsync(3000) // zero, and the first try: still Drop 001
    expect(home.get('#drop h2').text()).toBe('Drop 001')
    await vi.advanceTimersByTimeAsync(5000) // the second try, 5 seconds later
    expect(home.get('#drop h2').text()).toBe('Drop 002')
    expect(asked('/store/next-drop')).toBe(2)
  })

  it('leaves the page as it was when the drop did not come out', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-18T16:59:58Z'), toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    api.answers.set('/store/next-drop', [announced('2026-12-18T16:59:58.000Z'), { now: RELEASE, next: null }])
    api.answers.set('/store/home', [withDrop('Drop 001', '2026-12-18T16:59:58.000Z')])
    const home = await page()
    await vi.advanceTimersByTimeAsync(3000 + 60_000)
    expect(home.get('#drop h2').text()).toBe('Drop 001')
    expect(asked('/store/home')).toBe(6) // the page, then 0, 5, 15, 30 and 60 seconds
    expect(asked('/store/next-drop')).toBe(2) // the band is asked again: the drop is no longer announced
  })

  it('starts the retries for a zero passed while the phone slept', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-18T16:00:00Z'), toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    api.answers.set('/store/next-drop', [announced('2026-12-18T16:00:00.000Z'), { now: RELEASE, next: null }])
    api.answers.set('/store/home', [withDrop('Drop 001', '2026-12-18T16:00:00.000Z'), withDrop('Drop 002', RELEASE)])
    const home = await page()
    vi.setSystemTime(Date.parse('2026-12-18T17:30:00Z')) // the phone wakes after the release
    await vi.advanceTimersByTimeAsync(1500) // its next tick sees zero, and the first try follows at once
    expect(home.get('#drop h2').text()).toBe('Drop 002')
  })
})

describe('the release, when something goes wrong', () => {
  const RELEASE = '2026-12-18T17:00:00.000Z'
  const fakeAll = (now: string) => vi.useFakeTimers({ now: Date.parse(now), toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
  const named = (name: string, now: string): StoreHome => {
    const home = homeWithDrop()
    home.now = now
    home.shown!.name = name
    return home
  }

  it('keeps the drop on screen when a try fails, and tries again', async () => {
    fakeAll('2026-12-18T16:59:58Z')
    api.answers.set('/store/next-drop', [{ now: '2026-12-18T16:59:58.000Z', next: { name: 'Drop 002', introFr: '', introEn: '', releaseAt: RELEASE } }, { now: RELEASE, next: null }])
    api.answers.set('/store/home', [named('Drop 001', '2026-12-18T16:59:58.000Z'), new Error('the phone is still reconnecting'), named('Drop 002', RELEASE)])
    const home = await page()
    await vi.advanceTimersByTimeAsync(3000) // zero, and the first try fails
    expect(home.find('#drop').exists()).toBe(true)
    expect(home.get('#drop h2').text()).toBe('Drop 001')
    expect(home.get('section.top').text()).toContain('Voir le drop 001')
    await vi.advanceTimersByTimeAsync(5000) // the second try
    expect(home.get('#drop h2').text()).toBe('Drop 002')
  })

  it("keeps what the server drew when the browser's own try fails", async () => {
    const nuxtApp = useNuxtApp()
    // As after the server's drawing: the page carries the answer, but this request never ran here
    nuxtApp.payload.data.home = homeWithDrop()
    api.answers.set('/store/home', new Error('the phone is still reconnecting'))
    try {
      const home = await page()
      expect(api.asked.some((call) => call.path === '/store/home')).toBe(true)
      expect(home.get('#drop h2').text()).toBe('Drop 001')
    } finally {
      delete nuxtApp.payload.data.home
    }
  })
})

describe("the page's description", () => {
  it('describes the page and shares the first hoodie', async () => {
    api.answers.set('/store/home', homeWithDrop())
    await page()
    await flushPromises()
    expect(document.title).toBe('TUNIVIBE · Le streetwear de Tunisie')
    const meta = (name: string) => document.head.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content')
    expect(meta('description')).toBe("Certains hoodies portent les mots de la rue et de la scène rap. D'autres n'en portent aucun.")
    expect(meta('og:image')).toBe('https://api.test/api/photos/Sweat Camel-1-1600.webp')
  })
})
