import type { ProductList, ProductListItem } from '@tunivibe/schemas'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedInPinia } from '@/test-utils/session'

const item = (overrides: Partial<ProductListItem> = {}): ProductListItem => ({
  id: 'h1', name: 'Nuit', line: 'Ma phrase', audience: 'unisex', priceMillimes: 89500, status: 'live',
  photo: { id: 'p1', width: 1200, height: 1600, urls: { small: 'http://x/p1-480.webp', medium: 'm', large: 'l' } },
  stock: [
    { size: 's', total: 18, state: 'ok' },
    { size: 'm', total: 2, state: 'low' },
    { size: 'l', total: 0, state: 'out' },
  ],
  drop: null,
  ...overrides,
})
const listOf = (items: ProductListItem[], rest: Partial<ProductList> = {}): ProductList => ({ items, total: items.length, page: 1, pages: 1, ...rest })

describe('HoodiesView', () => {
  let answer: (query: URLSearchParams) => Response | Promise<Response>
  const fetch = vi.fn<(url: string) => Promise<Response>>(async (url) => answer(new URL(url).searchParams))
  const asked = () => fetch.mock.calls.map(([url]) => new URL(url).search)

  beforeEach(() => {
    answer = () => json(200, listOf([item()]))
    fetch.mockClear()
    vi.stubGlobal('fetch', fetch)
  })

  afterEach(() => {
    page.wrapper.unmount()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  let page: Awaited<ReturnType<typeof mountAt>>
  const open = async (path = '/hoodies') => {
    page = await mountAt(path, signedInPinia())
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    await flushPromises()
    return page
  }

  it('shows each hoodie with its photo, line, price, stock and status', async () => {
    answer = () =>
      json(200, listOf([item(), item({ id: 'h2', name: 'Jour', line: null, audience: 'women', priceMillimes: null, status: 'draft', photo: null, stock: [] }), item({ id: 'h3', status: 'soldOut' })]))
    const { wrapper } = await open()
    const [first, second, third] = wrapper.findAll('tbody tr')
    expect(first!.get('img').attributes()).toMatchObject({ src: 'http://x/p1-480.webp', alt: '' })
    for (const text of ['Nuit', 'Ma phrase', 'Mixte', '89,500 TND', 'S 18', 'M 2', 'En ligne']) expect(first!.text()).toContain(text)
    expect(first!.get('.stock__size--low').text()).toContain('stock faible')
    expect(first!.get('.stock__size--out').text()).toContain('épuisé')
    expect(first!.get('a').attributes('href')).toBe('/hoodies/h1')
    for (const text of ['Jour', 'Sans phrase', 'Femme', 'Brouillon']) expect(second!.text()).toContain(text)
    expect(second!.find('img').exists()).toBe(false)
    expect(third!.text()).toContain('Épuisé')
    expect(wrapper.text()).toContain('Orange : il reste 3 pièces ou moins dans au moins une couleur. Barré : épuisé.')
    expect(wrapper.get('a[href="/hoodies/nouveau"]').text()).toBe('Ajouter un hoodie')
  })

  it('searches once the typing stops, and keeps the search in the address', async () => {
    const { wrapper, router } = await open()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const search = wrapper.get('input[type="search"]')
    for (const text of ['é', 'ét', 'été']) {
      await search.setValue(text)
      vi.advanceTimersByTime(200)
    }
    expect(asked()).toHaveLength(1)
    vi.advanceTimersByTime(100)
    vi.useRealTimers()
    await vi.waitFor(() => expect(asked().at(-1)).toBe('?search=%C3%A9t%C3%A9'))
    expect(asked()).toHaveLength(2)
    expect(router.currentRoute.value.query).toEqual({ recherche: 'été' })
  })

  it('opens with the search and filters of its address', async () => {
    const { wrapper } = await open('/hoodies?recherche=ete&pour=femme&statut=epuise&page=3')
    expect(asked()).toEqual(['?search=ete&audience=women&status=soldOut&page=3'])
    expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('ete')
    expect(wrapper.findAll('select').map((select) => (select.element as HTMLSelectElement).value)).toEqual(['femme', 'epuise'])
  })

  it('empties the search when the list is opened again from the menu', async () => {
    const { wrapper, router } = await open('/hoodies?recherche=nuit')
    await router.push('/hoodies')
    await vi.waitFor(() => expect(asked().at(-1)).toBe(''))
    expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('')
  })

  it('never changes the search while it is being typed', async () => {
    const { wrapper, router } = await open()
    const search = wrapper.get<HTMLInputElement>('input[type="search"]')
    await search.setValue('nuit')
    // The address catches up with an older text
    await router.replace('/hoodies?recherche=nu')
    await flushPromises()
    expect(search.element.value).toBe('nuit')
  })

  it('ignores an unknown filter or page in the address', async () => {
    await open('/hoodies?pour=chat&statut=x&page=-2')
    expect(asked()).toEqual([''])
  })

  it('goes back to the first page when a filter changes', async () => {
    const { wrapper, router } = await open('/hoodies?page=2')
    await wrapper.get('select[aria-label="Statut"]').setValue('brouillon')
    await vi.waitFor(() => expect(asked().at(-1)).toBe('?status=draft'))
    expect(router.currentRoute.value.query).toEqual({ statut: 'brouillon' })
  })

  it('turns the pages', async () => {
    answer = (query) => json(200, listOf([item()], { total: 45, page: Number(query.get('page') ?? 1), pages: 3 }))
    const { wrapper } = await open('/hoodies?statut=brouillon')
    const buttons = () => wrapper.findAll<HTMLButtonElement>('.pages button')
    expect(buttons().map((button) => [button.text(), button.element.disabled])).toEqual([['Précédent', true], ['Suivant', false]])
    expect(wrapper.get('.pages').text()).toContain('Page 1 sur 3 · 45 hoodies')
    await buttons()[1]!.trigger('click')
    await vi.waitFor(() => expect(asked().at(-1)).toBe('?status=draft&page=2'))
    await vi.waitFor(() => expect(wrapper.get('.pages').text()).toContain('Page 2 sur 3'))
  })

  it('invites to add the first hoodie', async () => {
    answer = () => json(200, listOf([]))
    const { wrapper } = await open()
    expect(wrapper.text()).toContain("Aucun hoodie pour l'instant.")
    expect(wrapper.text()).toContain("tu peux l'enregistrer en brouillon et le compléter plus tard.")
    expect(wrapper.find('input[type="search"]').exists()).toBe(false)
  })

  it('says when nothing matches, and clears the search', async () => {
    answer = (query) => json(200, listOf(query.get('search') ? [] : [item()]))
    const { wrapper } = await open('/hoodies?recherche=zzz&statut=brouillon')
    expect(wrapper.text()).toContain('Aucun hoodie ne correspond à ta recherche.')
    await wrapper.findAll('button').find((button) => button.text() === 'Effacer la recherche')!.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Nuit'))
    expect(asked().at(-1)).toBe('')
    expect((wrapper.get('input[type="search"]').element as HTMLInputElement).value).toBe('')
  })

  it('says when the list cannot be loaded, and tries again', async () => {
    answer = () => json(500)
    const { wrapper } = await open()
    expect(wrapper.get('[role="alert"]').text()).toContain("La liste n'a pas pu être chargée.")
    answer = () => json(200, listOf([item()]))
    await wrapper.get('[role="alert"] button').trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Nuit'))
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('never replaces a newer answer with an older, slower one', async () => {
    const { wrapper } = await open()
    let slow!: (response: Response) => void
    answer = (query) =>
      query.get('status') === 'draft' ? new Promise<Response>((resolve) => (slow = resolve)) : json(200, listOf([item({ name: 'Le bon' })]))
    const status = wrapper.get('select[aria-label="Statut"]')
    await status.setValue('brouillon')
    await vi.waitFor(() => expect(asked()).toHaveLength(2))
    await status.setValue('en-ligne')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Le bon'))
    slow(json(200, listOf([item({ name: 'Trop tard' })])))
    await flushPromises()
    expect(wrapper.text()).not.toContain('Trop tard')
  })
})
