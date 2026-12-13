import type { DropListItem } from '@tunivibe/schemas'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedInPinia } from '@/test-utils/session'

const drop = (overrides: Partial<DropListItem> = {}): DropListItem => ({
  id: 'd2', name: 'Drop 002', introFr: 'La nuit.', releaseAt: '2026-12-18T17:00:00.000Z', outAt: null, announced: false,
  status: 'planned', hoodies: 4, drafts: 0, piecesSold: 0, piecesLeft: 40, ...overrides,
})

describe('DropsView', () => {
  let answer: () => Response
  const fetch = vi.fn<(url: string) => Promise<Response>>(async () => answer())
  let wrapper: VueWrapper

  beforeEach(() => vi.stubGlobal('fetch', fetch))
  afterEach(() => {
    wrapper.unmount()
    fetch.mockClear()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function open(drops: DropListItem[]) {
    answer = () => json(200, drops)
    ;({ wrapper } = await mountAt('/drops', signedInPinia()))
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    await flushPromises()
    return wrapper.findAll('tbody tr')
  }

  it('shows each drop with its sentence, date, hoodies and status', async () => {
    const [first] = await open([drop()])
    expect(new URL(fetch.mock.calls[0]![0]).pathname).toBe('/api/admin/drops')
    for (const text of ['Drop 002', 'La nuit.', 'Ven. 18 déc. 2026', '18:00', '4', 'Prévu']) expect(first!.text()).toContain(text)
    expect(first!.findAll('a').map((link) => link.attributes('href'))).toEqual(['/drops/d2', '/drops/d2'])
    expect(first!.get('a[aria-label]').attributes('aria-label')).toBe('Modifier Drop 002')
    expect(wrapper.get('a[href="/drops/nouveau"]').text()).toBe('Prévoir un drop')
  })

  it('shows the pieces sold of each drop, out of all its pieces', async () => {
    const rows = await open([drop({ id: 'a', piecesSold: 12, piecesLeft: 28 }), drop({ id: 'b', piecesSold: 0, piecesLeft: 0 })])
    expect(rows[0]!.text()).toContain('12 sur 40 pièces vendues')
    expect(rows[0]!.get('.sold__bar i').attributes('style')).toContain('width: 30%')
    expect(rows[1]!.text()).toContain('0 sur 0 pièce vendue')
  })

  it('has a word and a mark for each status', async () => {
    const rows = await open([
      drop({ id: 'a', status: 'undated', releaseAt: null }),
      drop({ id: 'b', status: 'planned' }),
      drop({ id: 'c', status: 'waiting' }),
      drop({ id: 'd', status: 'live' }),
      drop({ id: 'e', status: 'ended' }),
    ])
    expect(rows.map((row) => row.get('.status').text())).toEqual(['Sans date', 'Prévu', 'En attente', 'En cours', 'Terminé'])
    expect(rows.map((row) => row.get('.status').classes().at(-1))).toEqual(['status--ring-text', 'status--ring-info', 'status--dot-warning', 'status--dot-success', 'status--dot-line'])
    expect(rows[0]!.text()).toContain('Pas encore de date')
  })

  it('says "Annoncé" only before the release', async () => {
    const rows = await open([drop({ id: 'a', announced: true }), drop({ id: 'b' }), drop({ id: 'c', announced: true, status: 'live' })])
    expect(rows.map((row) => row.text().includes('Annoncé'))).toEqual([true, false, false])
  })

  it('warns about the drafts while the drop is not out', async () => {
    const rows = await open([drop({ id: 'a', drafts: 1 }), drop({ id: 'b', status: 'waiting', drafts: 2 }), drop({ id: 'c', status: 'live', outAt: '2026-12-04T17:00:00.000Z', drafts: 1 })])
    expect(rows.map((row) => (row.find('.drafts').exists() ? row.get('.drafts').text() : ''))).toEqual(['1 en brouillon', '2 en brouillon', ''])
  })

  it('invites to plan the first one', async () => {
    await open([])
    expect(wrapper.text()).toContain("Aucun drop pour l'instant.")
    expect(wrapper.text()).toContain("Prévois le premier : choisis ses hoodies, puis le jour et l'heure de sa sortie.")
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('says when the list cannot be loaded, and tries again', async () => {
    answer = () => json(500)
    ;({ wrapper } = await mountAt('/drops', signedInPinia()))
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain("La liste n'a pas pu être chargée."))
    answer = () => json(200, [drop()])
    await wrapper.get('[role="alert"] button').trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Drop 002'))
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})
