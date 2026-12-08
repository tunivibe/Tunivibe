import type { ProductList, ProductListItem } from '@tunivibe/schemas'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { installDialog } from '@/test-utils/dialog'
import { DROP_ID, hoodieItem, uuid } from '@/test-utils/drops'
import { json } from '@/test-utils/mountPage'
import AddHoodiesPanel from '@/views/drops/AddHoodiesPanel.vue'

beforeAll(installDialog)

describe('AddHoodiesPanel', () => {
  let answer: (query: URLSearchParams) => Response | Promise<Response>
  const fetch = vi.fn<(url: string) => Promise<Response>>(async (url) => answer(new URL(url).searchParams))
  const asked = () => fetch.mock.calls.map(([url]) => new URL(url).search)
  const listOf = (items: ProductListItem[], rest: Partial<ProductList> = {}) => json(200, { items, total: items.length, page: 1, pages: 1, ...rest })
  let wrapper: VueWrapper

  beforeEach(() => {
    fetch.mockClear()
    vi.stubGlobal('fetch', fetch)
  })
  afterEach(() => {
    wrapper.unmount()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function open(items: ProductListItem[], chosen: string[] = []) {
    answer = () => listOf(items)
    wrapper = mount(AddHoodiesPanel, { props: { open: false, dropId: DROP_ID, chosen }, attachTo: document.body }) as unknown as VueWrapper
    await wrapper.setProps({ open: true })
    await flushPromises()
  }
  const row = (name: string) => wrapper.findAll('li').find((one) => one.text().includes(name))!
  const box = (name: string) => row(name).get<HTMLInputElement>('input[type="checkbox"]')
  const button = (text: string) => wrapper.findAll('button').find((one) => one.text() === text)!
  const addButton = () => wrapper.get<HTMLButtonElement>('.add__button')

  it('lists the hoodies with their state, and adds the chosen ones in their order', async () => {
    await open([hoodieItem(1, { status: 'live', line: 'Ma phrase' }), hoodieItem(2, { status: 'draft' }), hoodieItem(3, { status: 'soldOut' })])
    expect(row('Hoodie 1').text()).toContain('En ligne')
    expect(row('Hoodie 1').text()).toContain('Ma phrase')
    expect(row('Hoodie 2').text()).toContain('Brouillon')
    expect(addButton().element.disabled).toBe(true)
    await box('Hoodie 3').setValue(true)
    expect(addButton().text()).toBe('Ajouter 1 hoodie')
    await box('Hoodie 1').setValue(true)
    expect(addButton().text()).toBe('Ajouter 2 hoodies')
    await addButton().trigger('click')
    expect((wrapper.emitted('add')![0]![0] as ProductListItem[]).map((one) => one.id)).toEqual([uuid(3), uuid(1)])
  })

  it('refuses the hoodies that are already in a drop, but takes back one just removed', async () => {
    const inDrop = (id: string, name: string) => ({ drop: { id, name, releaseAt: null, state: 'planned' } as const })
    await open([hoodieItem(1, inDrop(uuid(901), 'Drop 001')), hoodieItem(2, inDrop(DROP_ID, 'Drop 002')), hoodieItem(3, inDrop(DROP_ID, 'Drop 002')), hoodieItem(4)], [uuid(2), uuid(4)])
    expect(row('Hoodie 1').text()).toContain('Dans Drop 001')
    expect(row('Hoodie 2').text()).toContain('Déjà dans ce drop')
    expect(row('Hoodie 4').text()).toContain('Déjà dans ce drop')
    expect([1, 2, 3, 4].map((n) => box(`Hoodie ${n}`).element.disabled)).toEqual([true, true, false, true])
  })

  it('searches once the typing stops, and keeps what was chosen', async () => {
    await open([hoodieItem(1), hoodieItem(2)])
    await box('Hoodie 2').setValue(true)
    answer = () => listOf([hoodieItem(5)])
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const search = wrapper.get('input[type="search"]')
    for (const text of ['h', 'ho']) {
      await search.setValue(text)
      vi.advanceTimersByTime(200)
    }
    expect(asked()).toHaveLength(1)
    vi.advanceTimersByTime(100)
    vi.useRealTimers()
    await vi.waitFor(() => expect(wrapper.text()).toContain('Hoodie 5'))
    expect(asked()).toEqual(['', '?search=ho'])
    await box('Hoodie 5').setValue(true)
    await addButton().trigger('click')
    expect((wrapper.emitted('add')![0]![0] as ProductListItem[]).map((one) => one.id)).toEqual([uuid(2), uuid(5)])
  })

  it('never replaces a newer answer with an older, slower one', async () => {
    await open([hoodieItem(1)])
    let slow!: (response: Response) => void
    answer = (query) => (query.get('search') === 'a' ? new Promise<Response>((resolve) => (slow = resolve)) : listOf([hoodieItem(2)]))
    const search = wrapper.get('input[type="search"]')
    await search.setValue('a')
    await vi.waitFor(() => expect(asked()).toHaveLength(2))
    await search.setValue('ab')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Hoodie 2'))
    slow(listOf([hoodieItem(3)]))
    await flushPromises()
    expect(wrapper.text()).not.toContain('Hoodie 3')
  })

  it('brings the next ones, without showing one twice', async () => {
    await open([])
    answer = (query) => (query.get('page') === '2' ? listOf([hoodieItem(2), hoodieItem(3)], { total: 3, page: 2, pages: 2 }) : listOf([hoodieItem(1), hoodieItem(2)], { total: 3, pages: 2 }))
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    await flushPromises()
    await button('Afficher plus').trigger('click')
    await flushPromises()
    expect(asked().at(-1)).toBe('?page=2')
    expect(wrapper.findAll('li')).toHaveLength(3)
    expect(button('Afficher plus')).toBeUndefined()
  })

  it('starts again each time it is opened', async () => {
    await open([hoodieItem(1)])
    await box('Hoodie 1').setValue(true)
    await wrapper.get('input[type="search"]').setValue('x')
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(box('Hoodie 1').element.checked).toBe(false)
    expect(wrapper.get<HTMLInputElement>('input[type="search"]').element.value).toBe('')
  })

  it('says when there is nothing to choose', async () => {
    await open([])
    expect(wrapper.text()).toContain("Aucun hoodie pour l'instant.")
    await wrapper.get('input[type="search"]').setValue('zzz')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Aucun hoodie ne correspond à ta recherche.'))
  })

  it('says when the list cannot be loaded, and tries again', async () => {
    await open([])
    answer = () => json(500)
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain("Les hoodies n'ont pas pu être chargés.")
    answer = () => listOf([hoodieItem(1)])
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Hoodie 1')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})
