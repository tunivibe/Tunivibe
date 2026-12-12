import { mockNuxtImport, mountSuspended as mount } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { StoreNextDrop } from '@tunivibe/schemas'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FemmePage from '~/pages/femme.vue'
import HommePage from '~/pages/homme.vue'
import DropPage from '~/pages/nouveau-drop.vue'
import { manyHoodies, shopAnswer, shopColour, shopHoodie } from '../fixtures/shop'

const api = vi.hoisted(() => ({ answers: new Map<string, unknown>(), asked: [] as string[] }))

mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string, query?: Record<string, string>) => {
    const key = query?.for ? `${path}?for=${query.for}` : path
    api.asked.push(key)
    const stored = api.answers.get(key)
    // A list gives its answers in turn, the last one again and again
    const found = Array.isArray(stored) ? (stored.length > 1 ? stored.shift() : stored[0]) : stored
    // A function is a slow answer: it answers when it is ready
    const answer = typeof found === 'function' ? await (found as () => Promise<unknown>)() : found
    if (answer instanceof Error || answer === undefined) throw answer ?? new Error(`no answer for ${key}`)
    return structuredClone(answer)
  },
}))

const mounted: { unmount(): void }[] = []
const mountSuspended: typeof mount = async (...args) => {
  const wrapper = await mount(...args)
  mounted.push(wrapper)
  // The test kit's navigation to the page can land after the mount: the test acts once it has
  const route = (args[1] as { route?: string } | undefined)?.route
  if (route) await vi.waitFor(() => expect(useRouter().currentRoute.value.fullPath).toBe(route))
  return wrapper
}
const men = (route = '/fr/homme') => mountSuspended(HommePage, { route })
const women = (route = '/fr/femme') => mountSuspended(FemmePage, { route })
const drop = (route = '/fr/nouveau-drop') => mountSuspended(DropPage, { route })
const query = () => useRouter().currentRoute.value.query
const cards = (page: Awaited<ReturnType<typeof men>>) => page.findAll('.shop__grid > li')
const settle = async () => {
  for (let turn = 0; turn < 4; turn += 1) await flushPromises()
}
/** Does something that changes the address, and waits until the page has moved there. */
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

const RELEASE = '2026-12-18T17:00:00.000Z'
const noNext: StoreNextDrop = { now: '2026-12-11T12:00:00.000Z', next: null }

/** Four hoodies in size M (one of them only in white), one sold out, one in L only. */
const varied = () => [
  shopHoodie('Sweat Noir', { isNew: true, seenAt: '2026-12-10T00:00:00.000Z', colours: [shopColour('noir', { s: true, m: true, l: true }, 'sweat-noir')] }),
  shopHoodie('Sweat Mixte', { audience: 'unisex', seenAt: '2026-12-09T00:00:00.000Z', colours: [shopColour('noir', { m: false, l: true }, 'sweat-mixte'), shopColour('blanc', { m: true, l: true }, 'sweat-mixte')] }),
  shopHoodie('Sweat Gris', { price: 120_000, seenAt: '2026-12-08T00:00:00.000Z', colours: [shopColour('gris', { m: true }, 'sweat-gris')] }),
  shopHoodie('Sweat Camel', { price: 99_000, seenAt: '2026-12-07T00:00:00.000Z', colours: [shopColour('noir', { m: true, xl: false }, 'sweat-camel')] }),
  shopHoodie('Sweat Épuisé', { seenAt: '2026-12-06T00:00:00.000Z', colours: [shopColour('noir', { m: false, l: false }, 'sweat-epuise')] }),
  shopHoodie('Sweat Large', { seenAt: '2026-12-05T00:00:00.000Z', colours: [shopColour('noir', { l: true }, 'sweat-large')] }),
]

beforeEach(() => {
  api.answers.clear()
  api.asked.length = 0
  api.answers.set('/store/next-drop', noNext)
  for (const key of ['shop-men', 'shop-women', 'shop-drop', 'next-drop']) clearNuxtData(key)
  for (const key of ['drop-zero', 'server-clock', 'rendered-at']) clearNuxtState(key)
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.useRealTimers()
})

describe('the three doors', () => {
  it('names Homme and Femme, with the way back home', async () => {
    api.answers.set('/store/hoodies?for=men', shopAnswer(manyHoodies(27)))
    const page = await men()
    expect(page.get('h1').text()).toBe('Homme')
    const crumbs = page.get('nav.shop__crumbs')
    expect(crumbs.text().replace(/\s+/g, ' ')).toBe('Accueil / Homme')
    expect(crumbs.get('a').attributes('href')).toBe('/fr')
    expect(page.get('.shop__count').text()).toBe('27 pièces')
    expect(cards(page)).toHaveLength(12)

    api.answers.set('/store/hoodies?for=women', shopAnswer([shopHoodie('Sweat Femme', { audience: 'women' })]))
    const her = await women()
    expect(her.get('h1').text()).toBe('Femme')
    expect(her.get('.shop__count').text()).toBe('1 pièce')
  })

  it('titles Nouveau drop with the drop and its sentence, in English when written', async () => {
    const answer = shopAnswer(varied(), { drop: { name: 'Drop 001', introFr: 'Le premier drop.', introEn: 'The first drop.' } })
    api.answers.set('/store/hoodies?for=drop', answer)
    const page = await drop()
    expect(page.get('h1').text()).toBe('Drop 001')
    expect(page.get('.shop__intro').text()).toBe('Le premier drop.')
    expect(page.get('nav.shop__crumbs').text().replace(/\s+/g, ' ')).toBe('Accueil / Nouveau drop')
    page.unmount()
    mounted.length = 0

    clearNuxtData('shop-drop')
    expect((await drop('/en/new-drop')).get('.shop__intro').text()).toBe('The first drop.')
    clearNuxtData('shop-drop')
    api.answers.set('/store/hoodies?for=drop', shopAnswer(varied(), { drop: { name: 'Drop 001', introFr: 'Le premier drop.', introEn: '' } }))
    expect((await drop('/en/new-drop')).get('.shop__intro').text()).toBe('Le premier drop.')
  })

  it('marks what is new on Homme and Femme, never on Nouveau drop', async () => {
    api.answers.set('/store/hoodies?for=men', shopAnswer(varied()))
    expect((await men()).findAll('.card__new').map((tag) => tag.text())).toEqual(['Nouveau'])
    api.answers.set('/store/hoodies?for=drop', shopAnswer(varied(), { drop: { name: 'Drop 001', introFr: '', introEn: '' } }))
    expect((await drop()).findAll('.card__new')).toHaveLength(0)
  })
})

describe('the filters', () => {
  beforeEach(() => {
    api.answers.set('/store/hoodies?for=men', shopAnswer(varied()))
  })

  it('counts the pieces in the chosen sizes', async () => {
    expect((await men('/fr/homme?size=M')).get('.shop__count').text()).toBe('4 pièces en taille M')
    expect((await men('/fr/homme?size=M,L')).get('.shop__count').text()).toBe('5 pièces en taille M ou L')
  })

  it('links Homme and Femme, keeping the other filters', async () => {
    const page = await men('/fr/homme?size=M&sort=price-up&shown=24')
    const links = page.get('.shop__side').findAll('.shop__category a')
    expect(links.map((link) => link.text())).toEqual(['Homme', 'Femme'])
    expect(links[0]!.attributes('aria-current')).toBe('page')
    expect(links[1]!.attributes('href')).toBe('/fr/femme?size=M&sort=price-up')
  })

  it('narrows the grid when a size is chosen, and writes it in the address', async () => {
    const page = await men()
    expect(cards(page)).toHaveLength(6)
    await changes(() => page.get('.shop__side input[name="size"][value="M"]').setValue(true))
    expect(query()).toEqual({ size: 'M' })
    expect(cards(page)).toHaveLength(4)
    // The size in stock is the white one: the card shows it, and opens it
    const mixte = cards(page).find((card) => card.text().includes('Sweat Mixte'))!
    expect(mixte.get('a').attributes('href')).toBe('/fr/hoodie/sweat-mixte?colour=blanc')
  })

  it('keeps every change made before the address catches up', async () => {
    const page = await men()
    const side = page.get('.shop__side')
    // Two quick clicks: the second comes before the first has reached the address
    await side.get('input[name="size"][value="M"]').setValue(true)
    await side.get('input[name="colour"][value="noir"]').setValue(true)
    await vi.waitFor(() => expect(query()).toEqual({ size: 'M', colour: 'noir' }))
    await settle()
    expect(page.get('.shop__count').text()).toBe('2 pièces en taille M')
    expect((side.get('input[name="size"][value="M"]').element as HTMLInputElement).checked).toBe(true)
  })

  it('follows the chosen colour', async () => {
    const page = await men('/fr/homme?size=M&colour=noir')
    expect(cards(page).map((card) => card.get('.card__name').text())).toEqual(['Sweat Noir', 'Sweat Camel'])
    expect(cards(page)[0]!.get('a').attributes('href')).toBe('/fr/hoodie/sweat-noir?colour=noir')
  })

  it('clears every filter but the sort', async () => {
    const page = await men('/fr/homme?size=M&colour=noir&available=1&sort=price-up')
    // A link (it works without JavaScript); the test kit doesn't follow link clicks, so the test goes there
    const href = page.get('.shop__side .shop__clear').attributes('href')!
    expect(href).toBe('/fr/homme?sort=price-up')
    await changes(() => useRouter().replace(href))
    expect(cards(page)).toHaveLength(6)
  })

  it('swaps a price range typed backwards', async () => {
    const page = await men()
    const side = page.get('.shop__side')
    await side.get('input[name="min"]').setValue('120')
    await side.get('input[name="max"]').setValue('60')
    await changes(() => side.get('input[name="max"]').trigger('change'))
    expect(query()).toEqual({ min: '60', max: '120' })
    expect(page.get('.shop__count').text()).toBe('6 pièces')
    expect((side.get('input[name="min"]').element as HTMLInputElement).value).toBe('60')
  })

  it('sorts from the list', async () => {
    const page = await men()
    const select = page.get('select[name="sort"]')
    expect(select.findAll('option').map((option) => option.text())).toEqual(['Nouveautés', 'Prix croissant', 'Prix décroissant'])
    await changes(() => select.setValue('price-down'))
    expect(query()).toEqual({ sort: 'price-down' })
    expect(cards(page)[0]!.get('.card__name').text()).toBe('Sweat Gris')
    expect(cards(page).at(-1)!.get('.card__name').text()).toBe('Sweat Épuisé')
  })

  it('is a form that works without JavaScript', async () => {
    const page = await men()
    const form = page.get('form.shop__side')
    expect(form.attributes('method')).toBe('get')
    expect(form.findAll('input[name="colour"]').map((input) => input.attributes('value'))).toEqual(['noir', 'blanc', 'gris'])
    expect(form.find('input[name="available"]').attributes('value')).toBe('1')
    expect(form.find('input[name="min"]').exists()).toBe(true)
    expect(page.get('select[name="sort"]').attributes('form')).toBe(form.attributes('id'))
  })
})

describe('more hoodies', () => {
  it('shows what the address says, then 12 more', async () => {
    api.answers.set('/store/hoodies?for=men', shopAnswer(manyHoodies(50)))
    const page = await men('/fr/homme?shown=36')
    expect(cards(page)).toHaveLength(36)
    expect(page.get('.shop__shown').text()).toBe('36 sur 50')
    const href = page.get('.shop__more a').attributes('href')!
    expect(href).toBe('/fr/homme?shown=48')
    await changes(() => useRouter().replace(href))
    expect(cards(page)).toHaveLength(48)
  })

  it('stops when everything is shown', async () => {
    api.answers.set('/store/hoodies?for=men', shopAnswer(manyHoodies(12)))
    expect((await men()).find('.shop__more').exists()).toBe(false)
  })
})

describe('when nothing is shown', () => {
  it('lets each filter be removed on its own when nothing matches', async () => {
    api.answers.set('/store/hoodies?for=men', shopAnswer(varied()))
    const page = await men('/fr/homme?size=XL&colour=blanc&min=60&max=120&available=1')
    expect(cards(page)).toHaveLength(0)
    const empty = page.get('.shop-empty')
    expect(empty.text()).toContain('Aucune pièce ne correspond à ces filtres.')
    expect(empty.text()).toContain('Retire un des filtres ci-dessous, ou efface-les tous pour voir toutes les pièces.')
    const chips = empty.findAll('.shop-empty__chip')
    expect(chips.map((chip) => chip.text().replace('×', '').trim())).toEqual(['Taille XL', 'Blanc', '60 – 120 TND', 'En stock seulement'])
    expect(chips[1]!.attributes('aria-label')).toBe('Retirer : Blanc')
    await changes(() => chips[1]!.trigger('click'))
    expect(query()).toEqual({ size: 'XL', min: '60', max: '120', available: '1' })
  })

  it('says when there is nothing behind the door yet', async () => {
    api.answers.set('/store/hoodies?for=women', shopAnswer([]))
    const page = await women()
    expect(page.text()).toContain('Pas encore de hoodies ici.')
    expect(page.find('form').exists()).toBe(false)
    expect(page.get('.shop__state a').attributes('href')).toBe('/fr/homme')
  })

  it('waits for the answer before drawing, never saying there is nothing', async () => {
    let open!: () => void
    const gate = new Promise<void>((resolve) => (open = resolve))
    api.answers.set('/store/hoodies?for=men', async () => {
      await gate
      return shopAnswer(varied())
    })
    setTimeout(() => open(), 30)
    const page = await men()
    expect(page.text()).not.toContain('Pas encore de hoodies ici.')
    expect(cards(page)).toHaveLength(6)
  })

  it('keeps saying the shop is down while it tries again', async () => {
    let open!: () => void
    const gate = new Promise<void>((resolve) => (open = resolve))
    api.answers.set('/store/hoodies?for=men', [
      new Error('down'),
      async () => {
        await gate
        return shopAnswer(varied())
      },
    ])
    const page = await men()
    await page.get('.shop__state button').trigger('click')
    await settle()
    expect(page.text()).toContain("La boutique ne répond pas pour l'instant.")
    expect(page.text()).not.toContain('Pas encore de hoodies ici.')
    expect(page.get('.shop__state button').attributes('aria-busy')).toBe('true')
    open()
    await settle()
    expect(cards(page)).toHaveLength(6)
  })

  it('says when the shop does not answer, and tries again', async () => {
    api.answers.set('/store/hoodies?for=men', [new Error('down'), shopAnswer(varied())])
    const page = await men()
    expect(page.text()).toContain("La boutique ne répond pas pour l'instant. Réessaie dans un moment.")
    expect(page.text()).not.toContain('Pas encore de hoodies ici.')
    await page.get('.shop__state button').trigger('click')
    await settle()
    expect(cards(page)).toHaveLength(6)
  })

  it("keeps what the server drew when the browser's own try fails", async () => {
    const nuxtApp = useNuxtApp()
    // As after the server's drawing: the page carries the answer, but this request never ran here
    nuxtApp.payload.data['shop-drop'] = shopAnswer(varied(), { drop: { name: 'Drop 001', introFr: '', introEn: '' } })
    api.answers.set('/store/hoodies?for=drop', new Error('down'))
    try {
      const page = await drop()
      expect(api.asked).toContain('/store/hoodies?for=drop')
      expect(page.get('h1').text()).toBe('Drop 001')
      expect(cards(page)).toHaveLength(6)
    } finally {
      delete nuxtApp.payload.data['shop-drop']
    }
  })
})

describe('Nouveau drop without a drop', () => {
  it('shows the announced drop, never its hoodies', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-11T12:00:00Z'), toFake: ['Date', 'setInterval', 'clearInterval'] })
    const next = { name: 'Drop 002', introFr: '', introEn: '', releaseAt: RELEASE }
    api.answers.set('/store/next-drop', { now: '2026-12-11T12:00:00.000Z', next })
    api.answers.set('/store/hoodies?for=drop', shopAnswer([], { next }))
    const page = await drop()
    await settle()
    const state = page.get('.shop__state')
    expect(state.text()).toContain('Drop 002')
    expect(state.text()).toContain('Vendredi 18 décembre à 18:00')
    expect(state.get('time').text()).toMatch(/^7 j/)
    expect(state.findAll('a').map((link) => link.attributes('href'))).toEqual(['/fr/homme', '/fr/femme'])
    expect(cards(page)).toHaveLength(0)
  })

  it('says so when nothing is announced', async () => {
    api.answers.set('/store/hoodies?for=drop', shopAnswer([]))
    const page = await drop()
    expect(page.get('h1').text()).toBe('Nouveau drop')
    expect(page.get('.shop__state').text()).toContain('Pas de drop en ce moment.')
  })

  it('filters the drop by Homme or Femme, Mixte under both', async () => {
    api.answers.set('/store/hoodies?for=drop', shopAnswer([shopHoodie('Lui'), shopHoodie('Elle', { audience: 'women' }), shopHoodie('Tous', { audience: 'unisex' })], { drop: { name: 'Drop 001', introFr: '', introEn: '' } }))
    const page = await drop()
    const parts = page.get('.shop__side').findAll('input[name="part"]')
    expect(parts.map((input) => input.attributes('value'))).toEqual(['', 'men', 'women'])
    await changes(() => parts[2]!.setValue(true))
    expect(query()).toEqual({ part: 'women' })
    expect(cards(page).map((card) => card.get('.card__name').text())).toEqual(['Elle', 'Tous'])
    expect(page.get('select[name="sort"]').findAll('option')[0]!.text()).toBe("L'ordre du drop")
  })
})

describe('the phone panel', () => {
  it('opens, shows the count, and closes', async () => {
    api.answers.set('/store/hoodies?for=men', shopAnswer(varied()))
    const page = await men()
    await page.get('.shop__toggle').trigger('click')
    const panel = page.get('dialog.shop__panel')
    expect(panel.attributes('open')).toBeDefined()
    expect(panel.find('select[name="sort"]').exists()).toBe(true)
    await changes(() => panel.get('input[name="size"][value="L"]').setValue(true))
    const show = panel.get('.shop__show')
    expect(show.text()).toBe('Afficher 3 pièces')
    // The page's own count is hidden behind the panel: the panel says it too, politely
    expect(panel.get('[aria-live="polite"]').text()).toBe('3 pièces en taille L')
    await show.trigger('click')
    expect(page.get('dialog.shop__panel').attributes('open')).toBeUndefined()

    await page.get('.shop__toggle').trigger('click')
    await page.get('dialog.shop__panel').trigger('keydown', { key: 'Escape' })
    expect(page.get('dialog.shop__panel').attributes('open')).toBeUndefined()
  })
})

describe('in English', () => {
  it('speaks English', async () => {
    api.answers.set('/store/hoodies?for=men', shopAnswer(manyHoodies(27)))
    const page = await men('/en/men')
    expect(page.get('h1').text()).toBe('Men')
    expect(page.get('.shop__count').text()).toBe('27 pieces')
    expect(page.get('.shop__more a').text()).toBe('Show more')
    expect(page.get('.shop__shown').text()).toBe('12 of 27')
    expect(cards(page)[0]!.get('a').attributes('href')).toBe('/en/hoodie/sweat-1?colour=noir')
  })
})
