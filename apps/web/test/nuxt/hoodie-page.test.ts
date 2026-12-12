import { mockNuxtImport, mountSuspended as mount } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HoodiePage from '~/pages/hoodie/[slug].vue'
import { hoodieColour, hoodieDetail, hoodiePage } from '../fixtures/hoodie'
import { shopColour, shopHoodie } from '../fixtures/shop'

const api = vi.hoisted(() => ({ answers: new Map<string, unknown>(), asked: [] as string[] }))

mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string) => {
    api.asked.push(path)
    const stored = api.answers.get(path)
    const found = Array.isArray(stored) ? (stored.length > 1 ? stored.shift() : stored[0]) : stored
    const answer = typeof found === 'function' ? await (found as () => Promise<unknown>)() : found
    if (answer instanceof Error || answer === undefined) throw answer ?? new Error(`no answer for ${path}`)
    return structuredClone(answer)
  },
}))

const notFound = () => Object.assign(new Error('Not Found'), { statusCode: 404 })
const PATH = '/store/hoodies/sweat-noir'

const mounted: { unmount(): void }[] = []
const page = async (route = '/fr/hoodie/sweat-noir') => {
  const wrapper = await mount(HoodiePage, { route })
  mounted.push(wrapper)
  // The test kit's navigation to the page can land after the mount: the test acts once it has
  await vi.waitFor(() => expect(useRouter().currentRoute.value.fullPath).toBe(route))
  return wrapper
}
const query = () => useRouter().currentRoute.value.query
const settle = async () => {
  for (let turn = 0; turn < 4; turn += 1) await flushPromises()
}
async function changes(action: () => Promise<unknown>) {
  const router = useRouter()
  // A navigation that succeeded and leads somewhere new: the router reports cancelled ones too
  const from = router.currentRoute.value.fullPath
  const done = new Promise<void>((resolve) => {
    const stop = router.afterEach((to, _from, failure) => {
      if (failure || to.fullPath === from) return
      stop()
      resolve()
    })
  })
  await action()
  await done
  await settle()
}
const photos = (wrapper: Awaited<ReturnType<typeof page>>) => wrapper.findAll('.hoodie-gallery img').map((img) => img.attributes('src'))
const size = (wrapper: Awaited<ReturnType<typeof page>>, letter: string) => wrapper.findAll('.hoodie-choice__size').find((button) => button.text() === letter)!
const colour = (wrapper: Awaited<ReturnType<typeof page>>, key: string) => wrapper.get(`.hoodie-choice__colour[value="${key}"]`)

let observers: IntersectionObserverCallback[] = []
beforeEach(() => {
  api.answers.clear()
  api.asked.length = 0
  clearNuxtData('hoodie-sweat-noir')
  observers = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        observers.push(callback)
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.unstubAllGlobals()
})

describe('the top of the page', () => {
  it.each([
    ['men', 'Accueil / Homme / Sweat Noir', ['/fr', '/fr/homme']],
    ['women', 'Accueil / Femme / Sweat Noir', ['/fr', '/fr/femme']],
    ['unisex', 'Accueil / Homme · Femme / Sweat Noir', ['/fr', '/fr/homme', '/fr/femme']],
  ] as const)('puts a %s hoodie under its doors', async (audience, text, links) => {
    api.answers.set(PATH, hoodiePage(hoodieDetail({ audience })))
    const wrapper = await page()
    const crumbs = wrapper.get('nav.hoodie__crumbs')
    expect(crumbs.text().replace(/\s+/g, ' ')).toBe(text)
    expect(crumbs.findAll('a').map((link) => link.attributes('href'))).toEqual(links)
  })

  it('shows the name, the line, its source, the price and "En bref"', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page()
    expect(wrapper.get('h1').text()).toBe('Sweat Noir')
    expect(wrapper.get('.hoodie__line').text()).toBe('Ma phrase à moi')
    expect(wrapper.get('.hoodie__source').text()).toBe('La rue')
    expect(wrapper.get('.hoodie__price').text()).toBe('89,500 TND')
    expect(wrapper.get('.hoodie__summary').text()).toBe('Un hoodie en coton épais.')
  })
})

describe('the colour', () => {
  it("opens on the address's colour, photos and sizes included", async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page('/fr/hoodie/sweat-noir?colour=blanc')
    expect(photos(wrapper)).toEqual(['https://api.test/api/photos/blanc-1-960.webp'])
    expect(colour(wrapper, 'blanc').attributes('aria-pressed')).toBe('true')
    expect(size(wrapper, 'S').attributes('disabled')).toBeDefined()
  })

  it('ignores a colour the hoodie does not have', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page('/fr/hoodie/sweat-noir?colour=violet')
    expect(colour(wrapper, 'noir').attributes('aria-pressed')).toBe('true')
    expect(photos(wrapper)).toHaveLength(3)
  })

  it('swaps the photos and sizes and writes the address, keeping the size when it can', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page()
    await size(wrapper, 'L').trigger('click')
    await changes(() => colour(wrapper, 'blanc').trigger('click'))
    expect(query()).toEqual({ colour: 'blanc' })
    expect(photos(wrapper)).toEqual(['https://api.test/api/photos/blanc-1-960.webp'])
    expect(size(wrapper, 'L').attributes('aria-pressed')).toBe('true')
    // S is left in black, not in white: it is unchosen
    await changes(() => colour(wrapper, 'noir').trigger('click'))
    await size(wrapper, 'S').trigger('click')
    await changes(() => colour(wrapper, 'blanc').trigger('click'))
    expect(wrapper.findAll('.hoodie-choice__size[aria-pressed="true"]')).toHaveLength(0)
  })

  it('keeps the colour buttons where they were on screen when the photos change height', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page()
    // The test DOM has no layout: the colour buttons sit 300px below the top for each photo above them
    const form = wrapper.get('form.hoodie-choice__colours').element
    vi.spyOn(form, 'getBoundingClientRect').mockImplementation(() => ({ top: wrapper.findAll('.hoodie-gallery img').length * 300 }) as DOMRect)
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {})
    await changes(() => colour(wrapper, 'blanc').trigger('click'))
    // Black has 3 photos, white 1: the page moves up 600px with them
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ top: -600 }))
  })

  it('never keeps a size that is crossed out when the address changes the colour', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page('/fr/hoodie/sweat-noir?colour=noir')
    await size(wrapper, 'S').trigger('click')
    // As the Back button does, from elsewhere: S has no piece in white
    await changes(() => useRouter().push('/fr/hoodie/sweat-noir?colour=blanc'))
    expect(colour(wrapper, 'blanc').attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('.hoodie-choice__size[aria-pressed="true"]')).toHaveLength(0)
  })

  it('is a GET form, so it works without JavaScript', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page()
    const form = wrapper.get('form.hoodie-choice__colours')
    expect(form.attributes('method')).toBe('get')
    expect(form.findAll('button[name="colour"]').map((button) => button.attributes('value'))).toEqual(['noir', 'blanc'])
  })
})

describe('the size', () => {
  it('cannot choose a crossed-out size, and says what crossed out means', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page()
    const m = size(wrapper, 'M')
    expect(m.attributes('disabled')).toBeDefined()
    expect(m.attributes('aria-label')).toBe('M, épuisé')
    expect(wrapper.text()).toContain('Une taille barrée est épuisée.')
    expect(wrapper.get('.hoodie-choice__guide').attributes('href')).toBe('/fr/aide/guide-des-tailles')
  })

  it('says nothing about crossed-out sizes when none is', async () => {
    api.answers.set(PATH, hoodiePage(hoodieDetail({ colours: [hoodieColour('noir')] })))
    expect((await page()).text()).not.toContain('Une taille barrée est épuisée.')
  })

  it('asks for a size before adding, and moves the focus to the first size left', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page()
    document.body.append(wrapper.element)
    await wrapper.get('.hoodie-choice__add').trigger('click')
    expect(wrapper.get('.hoodie-choice__ask').text()).toBe('Choisis ta taille.')
    expect(document.activeElement?.textContent?.trim()).toBe('S')
    await size(wrapper, 'L').trigger('click')
    expect(wrapper.get('.hoodie-choice__ask').text()).toBe('')
  })

  it('stops asking for a size when the colour chosen has nothing left', async () => {
    api.answers.set(PATH, hoodiePage(hoodieDetail({ colours: [hoodieColour('noir', { m: true }), hoodieColour('blanc', { m: false })] })))
    const wrapper = await page()
    await wrapper.get('.hoodie-choice__add').trigger('click')
    expect(wrapper.get('.hoodie-choice__ask').text()).toBe('Choisis ta taille.')
    await changes(() => colour(wrapper, 'blanc').trigger('click'))
    expect(wrapper.get('.hoodie-choice__ask').text()).toBe('')
  })

  it('says when the colour, or the hoodie, is sold out', async () => {
    const someLeft = hoodieDetail({ colours: [hoodieColour('noir', { m: true }), hoodieColour('blanc', { m: false })] })
    api.answers.set(PATH, hoodiePage(someLeft))
    const wrapper = await page('/fr/hoodie/sweat-noir?colour=blanc')
    expect(wrapper.get('.hoodie-choice__add').text()).toBe('Épuisé dans cette couleur')
    expect(wrapper.get('.hoodie-choice__add').attributes('disabled')).toBeDefined()
    wrapper.unmount()
    mounted.length = 0
    clearNuxtData('hoodie-sweat-noir')

    api.answers.set(PATH, hoodiePage(hoodieDetail({ colours: [hoodieColour('noir', { m: false }), hoodieColour('blanc', { m: false })] })))
    const none = await page()
    expect(none.get('.hoodie-choice__add').text()).toBe('Épuisé')
    expect(none.findAll('.hoodie-choice__size:not([disabled])')).toHaveLength(0)
  })
})

describe('the rest of the page', () => {
  it('folds its sections, leaves out an empty one, and keeps the delivery placeholders', async () => {
    api.answers.set(PATH, hoodiePage(hoodieDetail({ fit: '' })))
    const wrapper = await page()
    const titles = wrapper.findAll('details summary').map((summary) => summary.text())
    expect(titles).toEqual(['Description et tissu', 'Livraison et retours', 'Entretien'])
    expect(wrapper.find('details').attributes('open')).toBeDefined()
    const delivery = wrapper.findAll('details')[1]!
    expect(delivery.text()).toContain('[En combien de jours, à quel prix]')
    expect(delivery.findAll('a').map((link) => link.attributes('href'))).toEqual(['/fr/aide/livraison', '/fr/aide/retours'])
    expect(wrapper.text()).toContain('Paiement à la livraison')
  })

  it('keeps the hoodie texts in French on the English page, marked so', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page('/en/hoodie/sweat-noir')
    expect(wrapper.get('details summary').text()).toBe('Description and fabric')
    const text = wrapper.get('details .hoodie-sections__text')
    expect(text.text()).toContain('Coton 400 g.')
    expect(text.attributes('lang')).toBe('fr')
    expect(wrapper.get('.hoodie__summary').attributes('lang')).toBe('fr')
    expect(wrapper.get('.hoodie-choice__add').text()).toBe('Add to bag')
  })

  it('suggests other hoodies, and leaves the part out when there are none', async () => {
    const also = [shopHoodie('Sweat Gris', { colours: [shopColour('gris', { m: false }), shopColour('noir', { m: true })] }), shopHoodie('Sweat Camel')]
    api.answers.set(PATH, hoodiePage(hoodieDetail(), also))
    const wrapper = await page()
    const section = wrapper.get('.hoodie-also')
    expect(section.get('h2').text()).toBe('Tu aimeras aussi')
    const links = section.findAll('a').map((link) => link.attributes('href'))
    // The first colour with a piece left
    expect(links).toEqual(['/fr/hoodie/sweat-gris?colour=noir', '/fr/hoodie/sweat-camel?colour=noir'])
    wrapper.unmount()
    mounted.length = 0
    clearNuxtData('hoodie-sweat-noir')
    api.answers.set(PATH, hoodiePage(hoodieDetail(), []))
    expect((await page()).find('.hoodie-also').exists()).toBe(false)
  })

  it('shows the bar at the bottom once the button has left the screen', async () => {
    api.answers.set(PATH, hoodiePage())
    const wrapper = await page()
    expect(wrapper.find('.hoodie-bar').exists()).toBe(false)
    await size(wrapper, 'L').trigger('click')
    for (const callback of observers) {
      callback([{ isIntersecting: false, boundingClientRect: { top: -40 } } as IntersectionObserverEntry], {} as IntersectionObserver)
    }
    await settle()
    const bar = wrapper.get('.hoodie-bar')
    expect(bar.text()).toContain('Noir, taille L')
    expect(bar.text()).toContain('89,500 TND')
    for (const callback of observers) {
      callback([{ isIntersecting: true, boundingClientRect: { top: 300 } } as IntersectionObserverEntry], {} as IntersectionObserver)
    }
    await settle()
    expect(wrapper.find('.hoodie-bar').exists()).toBe(false)
  })
})

describe('when there is no hoodie to show', () => {
  it('says the hoodie is not on sale', async () => {
    api.answers.set(PATH, notFound())
    const wrapper = await page()
    expect(wrapper.get('h1').text()).toBe("Ce hoodie n'est pas en vente.")
    await vi.waitFor(() => expect(document.title).toBe("Ce hoodie n'est pas en vente. · TUNIVIBE"))
    expect(wrapper.findAll('.hoodie__missing a').map((link) => link.attributes('href'))).toEqual(['/fr/homme', '/fr/femme'])
  })

  it('says the shop is not answering, never that the hoodie is not on sale', async () => {
    api.answers.set(PATH, [new Error('timeout'), hoodiePage()])
    const wrapper = await page()
    expect(wrapper.text()).toContain("La boutique ne répond pas pour l'instant. Réessaie dans un moment.")
    expect(wrapper.text()).not.toContain("n'est pas en vente")
    await vi.waitFor(() => expect(document.title).not.toBe('Sweat Noir · TUNIVIBE'))
    await vi.waitFor(() => expect(document.title).toBe('TUNIVIBE'))
    await wrapper.get('.hoodie__down button').trigger('click')
    await settle()
    expect(wrapper.get('h1').text()).toBe('Sweat Noir')
  })
})
