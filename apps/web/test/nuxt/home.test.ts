import { mockNuxtImport, mountSuspended as mount } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HomeTop from '~/components/home/HomeTop.vue'
import IndexPage from '~/pages/index.vue'
import { card, emptyHome, homeWithDrop } from '../fixtures/home'

const api = vi.hoisted(() => ({ answers: new Map<string, unknown>(), asked: [] as { path: string; query?: Record<string, string> }[] }))

mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string, query?: Record<string, string>) => {
    api.asked.push({ path, query })
    const answer = api.answers.get(path)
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
  for (const key of ['shown-drop', 'header-over']) clearNuxtState(key)
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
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
