import type { DropConflict, DropDetail, ProductListItem, UpdateDropInput } from '@tunivibe/schemas'
import { flushPromises, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'
import { installDialog } from '@/test-utils/dialog'
import { DROP_ID, dropDetail, dropItem, hoodieItem, uuid } from '@/test-utils/drops'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedInPinia } from '@/test-utils/session'

beforeAll(installDialog)

type Body = UpdateDropInput & { id: string }
const draft = (n: number) => hoodieItem(n, { status: 'draft' })
const onSale = (n: number) => hoodieItem(n, { status: 'live' })
const waiting = (overrides: Partial<DropDetail> = {}) => dropDetail({ status: 'waiting', releaseAt: '2026-12-07T17:00:00.000Z', hoodies: [draft(1)], ...overrides })
const out = (overrides: Partial<DropDetail> = {}) =>
  dropDetail({ status: 'live', releaseAt: '2026-12-04T17:00:00.000Z', outAt: '2026-12-04T17:00:00.000Z', hoodies: [onSale(1), onSale(2)], ...overrides })

describe('DropView', () => {
  let api: Record<string, (body: Body) => Response | Promise<Response>>
  let calls: { what: string; body: Body }[]
  let stored: DropDetail
  let shop: ProductListItem[]
  let wrapper: VueWrapper
  let router: Router

  /** Saves like the API does: the drop comes back with its hoodies, and a new version. */
  const saved = (body: Body) => {
    const { saveId, productIds, hides: _hides, out: _out, version = 0, ...content } = body
    const known = [...stored.hoodies, ...shop]
    stored = { ...stored, ...content, id: body.id ?? DROP_ID, version: version + 1, recentSaveIds: [saveId], hoodies: productIds.map((id) => known.find((one) => one.id === id)!) }
    return json(200, stored)
  }
  const refuse = (conflict: DropConflict) => () => json(409, conflict)

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-08T10:00:00Z') })
    calls = []
    stored = dropDetail()
    shop = [onSale(11), draft(12), onSale(13)]
    api = {
      [`GET /admin/drops/${DROP_ID}`]: () => json(200, stored),
      [`PUT /admin/drops/${DROP_ID}`]: saved,
      'POST /admin/drops': saved,
      [`DELETE /admin/drops/${DROP_ID}`]: () => json(204),
      'GET /admin/drops': () => json(200, [dropItem()]),
      'GET /admin/products': () => json(200, { items: shop, total: shop.length, page: 1, pages: 1 }),
    }
    vi.stubGlobal(
      'fetch',
      vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
        const what = `${init?.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/api/, '')}`
        const body = init?.body ? JSON.parse(String(init.body)) : undefined
        calls.push({ what, body })
        return api[what]?.(body) ?? json(404)
      }),
    )
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function open(detail?: DropDetail, path = `/drops/${DROP_ID}`) {
    if (detail) stored = detail
    ;({ wrapper, router } = await mountAt(path, signedInPinia()))
    await vi.waitFor(() => expect(wrapper.find('.drop, .drop__gone').exists()).toBe(true))
    await flushPromises()
  }
  const button = (text: string, within: Pick<DOMWrapper<Element>, 'findAll'> = wrapper as Pick<DOMWrapper<Element>, 'findAll'>) =>
    within.findAll('button').find((one) => one.text() === text || one.attributes('aria-label') === text)!
  const field = (label: string) => {
    const found = wrapper.findAll('label').find((one) => one.text() === label)!
    return wrapper.get<HTMLInputElement>(`[id="${found.attributes('for')}"]`)
  }
  const errorOf = (input: Pick<DOMWrapper<Element>, 'attributes'>) =>
    (input.attributes()['aria-describedby'] ?? '').split(' ').filter(Boolean).map((id) => wrapper.get(`[id="${id}"]`).text()).join(' ')
  const question = () => wrapper.get<HTMLDialogElement>('dialog.confirm')
  const asks = () => (question().element.open ? question().text() : null)
  const reply = async (text: string) => {
    await button(text, question()).trigger('click')
    await flushPromises()
  }
  const save = async () => {
    await button('Enregistrer').trigger('click')
    await flushPromises()
  }
  const notice = () => wrapper.get('.save [role="alert"], .save [role="status"]').text()
  const sent = () => calls.filter((call) => call.what.startsWith('PUT') || call.what.startsWith('POST')).map((call) => call.body)
  const rows = () => wrapper.findAll('.row')
  const row = (n: number) => rows().find((one) => one.get('.row__name').text() === `Hoodie ${n}`)!
  const names = () => rows().map((one) => one.get('.row__name').text())
  const release = () => wrapper.get('section[aria-labelledby="drop-sortie"]')
  const warnings = () => wrapper.findAll('.warnings [role="status"]').map((one) => one.text())
  /** Opens the panel, ticks these hoodies and adds them */
  const add = async (...hoodies: number[]) => {
    await button('Ajouter des hoodies').trigger('click')
    await flushPromises()
    for (const n of hoodies) await wrapper.findAll('.panel li').find((one) => one.text().includes(`Hoodie ${n}`))!.get('input').setValue(true)
    await wrapper.get('.add__button').trigger('click')
    await flushPromises()
  }

  describe('opening', () => {
    it('starts an empty drop', async () => {
      await open(undefined, '/drops/nouveau')
      expect(wrapper.get('h1').text()).toBe('Nouveau drop')
      expect([field('Nom').element.value, field('Jour').element.value, rows().length]).toEqual(['', '', 0])
      expect(release().text()).toContain('Tu peux choisir la date plus tard.')
      expect(wrapper.text()).not.toContain('Supprimer ce drop')
    })

    it('shows a drop with its hoodies in order', async () => {
      await open()
      expect(wrapper.get('h1').text()).toContain('Drop 002')
      expect(wrapper.get('.head .status').text()).toBe('Prévu')
      expect([field('Nom').element.value, field('Une phrase sur ce drop').element.value]).toEqual(['Drop 002', 'La nuit.'])
      expect([field('Jour').element.value, field('Heure, en Tunisie').element.value]).toEqual(['2026-12-18', '18:00'])
      expect(release().text()).toContain('Vendredi 18 décembre à 18:00, dans 10 jours. Drop 001 se termine à ce moment.')
      expect(names()).toEqual(['Hoodie 1', 'Hoodie 2', 'Hoodie 3'])
      expect(rows().map((one) => one.get('.status').text())).toEqual(['Prêt', 'Prêt', 'Brouillon'])
      expect(rows().map((one) => one.find('.row__home').exists())).toEqual([true, true, false])
      expect(row(1).get('a').attributes('href')).toBe(`/hoodies/${uuid(1)}`)
      expect(warnings()).toEqual(['1 hoodie est encore en brouillon : il ne sortira pas avec le drop.'])
    })

    it('still works when the other drops cannot be read', async () => {
      api['GET /admin/drops'] = () => json(500)
      await open()
      expect(release().text()).toContain('Vendredi 18 décembre à 18:00, dans 10 jours.')
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    })

    it('says when the drop no longer exists', async () => {
      await open(undefined, `/drops/${uuid(77)}`)
      expect(wrapper.text()).toContain("Ce drop n'existe plus.")
      expect(wrapper.find('a[href="/drops"]').exists()).toBe(true)
    })
  })

  describe('saving', () => {
    it('creates a drop, and stays on it', async () => {
      stored = dropDetail({ hoodies: [], releaseAt: null, status: 'undated', introFr: '' })
      await open(undefined, '/drops/nouveau')
      await field('Nom').setValue('Drop 003')
      await field('Jour').setValue('2026-12-20')
      await add(12)
      await save()
      expect(sent()).toHaveLength(1)
      expect(sent()[0]).toMatchObject({ name: 'Drop 003', introFr: '', introEn: '', releaseAt: '2026-12-20T17:00:00.000Z', announced: false, productIds: [uuid(12)], hides: [] })
      expect(sent()[0]).not.toHaveProperty('version')
      expect(notice()).toBe('Modifications enregistrées.')
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/drops/${sent()[0]!.id}`))
      expect(wrapper.get('h1').text()).toContain('Drop 003')
    })

    it('sends everything, with what it knew of the release', async () => {
      await open()
      await field('En anglais').setValue('The night.')
      await button('Monter Hoodie 2').trigger('click')
      await wrapper.get('[role="switch"]').trigger('click')
      await save()
      expect(sent()).toEqual([
        expect.objectContaining({ version: 4, out: false, introEn: 'The night.', releaseAt: '2026-12-18T17:00:00.000Z', announced: true, productIds: [2, 1, 3].map(uuid), hides: [] }),
      ])
      // The status and the other drops are read again
      expect(calls.filter((call) => call.what === 'GET /admin/drops')).toHaveLength(2)
    })

    it('needs a name', async () => {
      await open(undefined, '/drops/nouveau')
      await save()
      expect(sent()).toEqual([])
      expect(errorOf(field('Nom'))).toContain('Indique un nom.')
      expect(document.activeElement).toBe(field('Nom').element)
    })

    it('asks before leaving with changes', async () => {
      await open()
      await field('Nom').setValue('Autre')
      await router.push('/hoodies')
      expect(asks()).toContain('Quitter sans enregistrer ?')
      await reply('Annuler')
      expect(router.currentRoute.value.path).toBe(`/drops/${DROP_ID}`)
      await router.push('/hoodies')
      await reply('Quitter')
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/hoodies'))
    })
  })

  describe('the date', () => {
    it('proposes 18:00 with the first day, and says it in words', async () => {
      await open(dropDetail({ releaseAt: null, status: 'undated' }))
      await field('Jour').setValue('2026-12-09')
      expect(field('Heure, en Tunisie').element.value).toBe('18:00')
      expect(release().text()).toContain('Mercredi 9 décembre à 18:00, demain.')
    })

    it('never takes a half-typed date for no date', async () => {
      await open()
      const day = field('Jour')
      // What the browser does with "18/12/aaaa": an empty value, and only this to tell the difference
      Object.defineProperty(day.element, 'validity', { configurable: true, value: { badInput: true } })
      await day.setValue('')
      await day.trigger('blur')
      await save()
      expect(sent()).toEqual([])
      expect(errorOf(day)).toContain('Cette date est incomplète.')
      expect(field('Heure, en Tunisie').element.value).toBe('18:00')
      Object.defineProperty(day.element, 'validity', { configurable: true, value: { badInput: false } })
      await day.setValue('2026-12-19')
      await save()
      expect(sent()[0]).toMatchObject({ releaseAt: '2026-12-19T17:00:00.000Z' })
    })

    it('notices a half-typed date even when its value never changed', async () => {
      await open(dropDetail({ releaseAt: null, status: 'undated' }))
      const day = field('Jour')
      Object.defineProperty(day.element, 'validity', { configurable: true, value: { badInput: true } })
      await day.trigger('blur')
      await save()
      expect(sent()).toEqual([])
      expect(errorOf(day)).toContain('Cette date est incomplète.')
    })

    it('refuses a date that has passed', async () => {
      await open()
      await field('Jour').setValue('2026-12-07')
      await save()
      expect(sent()).toEqual([])
      expect(errorOf(field('Jour'))).toContain('Choisis une date à venir.')
    })

    it("shows the API's message at the date when this computer's clock is wrong", async () => {
      await open()
      await field('Jour').setValue('2026-12-10')
      api[`PUT /admin/drops/${DROP_ID}`] = () => json(400, { message: 'Invalid input', issues: [{ path: 'releaseAt', message: 'Choisis une date à venir.' }] })
      await save()
      expect(errorOf(field('Jour'))).toContain('Choisis une date à venir.')
      expect(document.activeElement).toBe(field('Jour').element)
      await field('Jour').setValue('2026-12-11')
      expect(errorOf(field('Jour'))).not.toContain('Choisis une date à venir.')
    })

    it('is needed to announce the drop', async () => {
      await open(dropDetail({ releaseAt: null, status: 'undated' }))
      expect(wrapper.text()).toContain("La boutique montre son nom, sa phrase et le temps qu'il reste. Pas les hoodies.")
      await wrapper.get('[role="switch"]').trigger('click')
      await save()
      expect(sent()).toEqual([])
      expect(wrapper.get('section[aria-label="L\'annonce"]').text()).toContain("Choisis d'abord une date.")
    })

    it('is fixed once the drop is out', async () => {
      await open(out())
      expect(wrapper.get('.head .status').text()).toBe('En cours')
      expect([field('Jour').element.disabled, field('Heure, en Tunisie').element.disabled]).toEqual([true, true])
      expect(release().text()).toContain('Sorti vendredi 4 décembre à 18:00.')
      expect(release().text()).toContain('Le drop est sorti : sa date ne change plus.')
      expect(wrapper.find('[role="switch"]').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('Supprimer ce drop')
      expect(wrapper.text()).toContain("Le drop est sorti : un hoodie en ligne ajouté ici est en vente dès l'enregistrement.")
      expect(rows().map((one) => one.get('.status').text())).toEqual(['En ligne', 'En ligne'])
      await field('Nom').setValue('Autre nom')
      await save()
      expect(sent()[0]).toMatchObject({ out: true, name: 'Autre nom', releaseAt: '2026-12-04T17:00:00.000Z' })
    })
  })

  describe('the hoodies', () => {
    it('are moved with the keyboard, and the focus follows', async () => {
      await open()
      expect(button('Monter Hoodie 1')).toBeUndefined()
      expect(button('Descendre Hoodie 3')).toBeUndefined()
      button('Descendre Hoodie 1').element.focus()
      await button('Descendre Hoodie 1').trigger('click')
      await flushPromises()
      expect(names()).toEqual(['Hoodie 2', 'Hoodie 1', 'Hoodie 3'])
      expect(document.activeElement).toBe(button('Descendre Hoodie 1').element)
      expect(wrapper.get('.rows__said').text()).toBe('Hoodie 1 : place 2 sur 3.')
      await button('Descendre Hoodie 1').trigger('click')
      await flushPromises()
      // It can't go further: the focus stays on the same hoodie
      expect(document.activeElement).toBe(button('Monter Hoodie 1').element)
    })

    it('are added from the panel', async () => {
      await open()
      await add(12)
      expect(names()).toEqual(['Hoodie 1', 'Hoodie 2', 'Hoodie 3', 'Hoodie 12'])
      expect(wrapper.get<HTMLDialogElement>('dialog.panel').element.open).toBe(false)
      expect(warnings()).toEqual(['2 hoodies sont encore en brouillon : ils ne sortiront pas avec le drop.'])
    })

    it('say how to start', async () => {
      await open(undefined, '/drops/nouveau')
      expect(wrapper.text()).toContain('Ajoute les hoodies qui sortent ensemble.')
    })
  })

  describe('asking first', () => {
    it('asks before hiding a hoodie on sale; cancelling keeps the panel and its choices', async () => {
      await open()
      await add(11, 12)
      expect(asks()).toContain('Hoodie 11 est en vente.')
      expect(asks()).toContain("Il sera caché jusqu'à la sortie du drop.")
      await reply('Annuler')
      expect(wrapper.get<HTMLDialogElement>('dialog.panel').element.open).toBe(true)
      expect(wrapper.get('.add__button').text()).toBe('Ajouter 2 hoodies')
      expect(names()).toHaveLength(3)
      await wrapper.get('.add__button').trigger('click')
      await reply('Ajouter quand même')
      expect(names()).toEqual(['Hoodie 1', 'Hoodie 2', 'Hoodie 3', 'Hoodie 11', 'Hoodie 12'])
      await save()
      expect(sent()[0]).toMatchObject({ hides: [uuid(11)] })
    })

    it('asks before bringing out a drop whose time has passed', async () => {
      await open(waiting())
      expect(warnings()).toEqual(["L'heure est passée, mais aucun hoodie n'est en ligne. Mets-en un en ligne, ou choisis une autre date."])
      await add(11)
      expect(asks()).toContain("Drop 002 sortira dès l'enregistrement, et Drop 001 se terminera.")
      await reply('Sortir maintenant')
      await save()
      expect(sent()[0]).toMatchObject({ out: false, productIds: [uuid(1), uuid(11)], hides: [] })
    })

    describe('when the time passes while the page is open', () => {
      const RELEASES = "Drop 002 sortira dès l'enregistrement, et Drop 001 se terminera."
      const pass = () => vi.setSystemTime(new Date('2026-12-18T17:05:00Z'))

      it('no longer says that a hoodie would be hidden', async () => {
        await open(dropDetail({ hoodies: [draft(1)] }))
        pass()
        await add(11)
        expect(asks()).toContain(RELEASES)
        await reply('Sortir maintenant')
        await save()
        expect(asks()).toBeNull()
        expect(sent()).toHaveLength(1)
      })

      it('asks before the save that brings the drop out', async () => {
        await open(dropDetail({ hoodies: [draft(1)] }))
        await add(11)
        await reply('Ajouter quand même')
        pass()
        await save()
        expect(asks()).toContain(RELEASES)
        await reply('Annuler')
        expect(sent()).toEqual([])
        await save()
        await reply('Sortir maintenant')
        expect(sent()).toEqual([expect.objectContaining({ out: false, productIds: [uuid(1), uuid(11)] })])
      })

      it('asks too when the date of a waiting drop is moved, then put back', async () => {
        await open(waiting())
        await field('Jour').setValue('2026-12-20')
        await add(11)
        await reply('Ajouter quand même')
        await field('Jour').setValue('2026-12-07')
        await save()
        expect(asks()).toContain(RELEASES)
      })

      it('asks nothing when the drop had something to bring out: it is out already', async () => {
        await open()
        await field('Nom').setValue('Autre')
        pass()
        api[`PUT /admin/drops/${DROP_ID}`] = refuse({ reason: 'out' })
        await save()
        expect(asks()).toBeNull()
        expect(sent()).toHaveLength(1)
      })

      it('says it in the list of hoodies', async () => {
        await open(dropDetail({ hoodies: [draft(1)] }))
        expect(warnings()).toEqual(["Aucun hoodie n'est en ligne : le drop ne sortira pas."])
        pass()
        document.dispatchEvent(new Event('visibilitychange'))
        await flushPromises()
        expect(warnings()).toEqual(["L'heure est passée, mais aucun hoodie n'est en ligne. Mets-en un en ligne, ou choisis une autre date."])
      })
    })

    it('asks before removing a ready hoodie, not a draft', async () => {
      await open()
      await button('Retirer Hoodie 3').trigger('click')
      expect(asks()).toBeNull()
      expect(names()).toEqual(['Hoodie 1', 'Hoodie 2'])
      await button('Retirer Hoodie 1').trigger('click')
      expect(asks()).toContain('Retirer Hoodie 1 ?')
      expect(asks()).toContain('Il repassera en brouillon, pour ne pas être en vente tout de suite.')
      await reply('Annuler')
      expect(names()).toEqual(['Hoodie 1', 'Hoodie 2'])
      await button('Retirer Hoodie 1').trigger('click')
      await reply('Retirer')
      expect(names()).toEqual(['Hoodie 2'])
      expect(document.activeElement).toBe(wrapper.get('#drop-hoodies').element)
    })

    it('asks before removing the last one online of the drop the store shows', async () => {
      api['GET /admin/drops'] = () => json(200, [dropItem({ status: 'ended' })])
      await open(out({ hoodies: [onSale(1)] }))
      await button('Retirer Hoodie 1').trigger('click')
      expect(asks()).toContain("C'est le dernier hoodie en ligne de Drop 002. La boutique montrera de nouveau Drop 001.")
    })

    it('asks before deleting the drop', async () => {
      await open()
      await button('Supprimer ce drop').trigger('click')
      expect(asks()).toContain('Supprimer Drop 002 ?')
      expect(asks()).toContain('Ses hoodies sont gardés et repassent en brouillon.')
      await reply('Supprimer')
      expect(calls.at(-1)!.what === `DELETE /admin/drops/${DROP_ID}` || calls.some((call) => call.what === `DELETE /admin/drops/${DROP_ID}`)).toBe(true)
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/drops'))
    })
  })

  describe('when something changed meanwhile', () => {
    const put = `PUT /admin/drops/${DROP_ID}`

    it('says at the name, or at the date, what another drop has already', async () => {
      await open()
      await field('Nom').setValue('Drop 003')
      api[put] = refuse({ reason: 'taken' })
      await save()
      expect(errorOf(field('Nom'))).toContain('Un drop porte déjà ce nom.')
      expect(document.activeElement).toBe(field('Nom').element)
      api[put] = refuse({ reason: 'sameTime', drop: 'Drop 003' })
      await field('Nom').setValue('Drop 004')
      expect(errorOf(field('Nom'))).not.toContain('Un drop porte déjà ce nom.')
      await save()
      expect(errorOf(field('Jour'))).toContain('Drop 003 sort déjà à cette heure.')
      expect(notice()).toBe("Rien n'est enregistré : regarde ce qui est en rouge.")
    })

    it('marks the hoodies that are gone or elsewhere, and removes them without asking', async () => {
      await open()
      await field('Nom').setValue('Autre')
      api[put] = refuse({ reason: 'missing', productIds: [uuid(1)] })
      await save()
      expect(row(1).text()).toContain('Ce hoodie a été supprimé. Retire-le de la liste.')
      await button('Retirer Hoodie 1').trigger('click')
      expect(asks()).toBeNull()
      api[put] = refuse({ reason: 'elsewhere', hoodies: [{ id: uuid(2), drop: 'Drop 003' }] })
      await save()
      expect(row(2).text()).toContain('Ce hoodie est maintenant dans Drop 003. Retire-le de la liste.')
      await button('Retirer Hoodie 2').trigger('click')
      expect(names()).toEqual(['Hoodie 3'])
      api[put] = saved
      await save()
      expect(notice()).toBe('Modifications enregistrées.')
    })

    it('asks again when a colleague put a chosen hoodie on sale', async () => {
      await open()
      await add(12)
      api[put] = refuse({ reason: 'onSale', productIds: [uuid(12)] })
      await save()
      expect(asks()).toContain('Hoodie 12 est en vente.')
      await reply('Annuler')
      expect(sent()).toHaveLength(1)
      await save()
      api[put] = saved
      await reply('Ajouter quand même')
      expect(sent()).toHaveLength(3)
      expect(sent()[2]).toMatchObject({ hides: [uuid(12)] })
      expect(notice()).toBe('Modifications enregistrées.')
    })

    it('offers the version of a colleague', async () => {
      await open()
      await field('Nom').setValue('Le mien')
      api[put] = refuse({ reason: 'changed' })
      await save()
      expect(notice()).toContain("Quelqu'un a modifié ce drop pendant ce temps.")
      stored = dropDetail({ name: 'Le sien', version: 5 })
      await button('Recharger').trigger('click')
      await vi.waitFor(() => expect(field('Nom').element.value).toBe('Le sien'))
    })

    describe('and the drop came out', () => {
      const RELEASE = '2026-12-18T17:00:00.000Z'
      const released = () => out({ releaseAt: RELEASE, outAt: RELEASE, hoodies: [onSale(1), onSale(2), draft(3)] })
      const OUT = 'Le drop est sorti pendant ce temps. Vérifie tes changements, puis enregistre à nouveau.'
      const PUT_BACK = 'Remis dans la liste : sans drop, il resterait en vente. Pour le cacher, mets-le en brouillon sur sa page.'

      it('puts back a ready hoodie that was removed: it would stay on sale, not become a draft', async () => {
        await open()
        await field('Nom').setValue('Nouveau nom')
        await button('Retirer Hoodie 1').trigger('click')
        await reply('Retirer')
        stored = released()
        api[put] = refuse({ reason: 'out' })
        await save()
        expect(notice()).toBe(OUT)
        expect(names()).toEqual(['Hoodie 1', 'Hoodie 2', 'Hoodie 3'])
        expect(row(1).text()).toContain(PUT_BACK)
        expect(row(2).text()).not.toContain(PUT_BACK)
        api[put] = saved
        await save()
        expect(sent().at(-1)).toMatchObject({ out: true, name: 'Nouveau nom', productIds: [1, 2, 3].map(uuid) })
        expect(notice()).toBe('Modifications enregistrées.')
        expect(row(1).text()).not.toContain(PUT_BACK)
      })

      describe('after a save whose answer was lost', () => {
        /** Like the API: what the page believes about the release must be true */
        const strict = (body: Body) => (body.out === (stored.outAt !== null) ? saved(body) : json(409, { reason: 'out' }))
        const losesAnswer = (body: Body) => {
          strict(body)
          throw new TypeError('Failed to fetch')
        }
        /** It is 18:01: the drop came out with what it had */
        const comesOut = () => {
          vi.setSystemTime(new Date('2026-12-18T17:01:00Z'))
          const online = (one: ProductListItem) => (one.status === 'draft' ? one : { ...one, status: 'live' as const })
          stored = { ...stored, status: 'live', outAt: stored.releaseAt, hoodies: stored.hoodies.map(online) }
        }
        async function loseAnswer() {
          vi.setSystemTime(new Date('2026-12-18T16:50:00Z'))
          api[put] = losesAnswer
          await save()
          expect(notice()).toContain("L'enregistrement a échoué.")
          api[put] = strict
        }

        it('never leaves a hoodie on sale that was promised a draft', async () => {
          await open()
          await field('Nom').setValue('Premier essai')
          await loseAnswer()
          await button('Retirer Hoodie 1').trigger('click')
          await reply('Retirer')
          comesOut()
          await save()
          expect(sent()).toHaveLength(1)
          expect(notice()).toBe(OUT)
          expect(row(1).text()).toContain(PUT_BACK)
          // Back as it was: there is nothing left to send, and the note was read
          await save()
          expect(sent()).toHaveLength(1)
          expect(notice()).toBe('Modifications enregistrées.')
          expect(row(1).text()).not.toContain(PUT_BACK)
        })

        it('never says that a postponed date is saved when the drop is out', async () => {
          await open()
          await field('Nom').setValue('Premier essai')
          await loseAnswer()
          await field('Heure, en Tunisie').setValue('20:00')
          comesOut()
          await save()
          expect(sent()).toHaveLength(1)
          expect(notice()).toBe(OUT)
          expect([field('Heure, en Tunisie').element.value, field('Heure, en Tunisie').element.disabled]).toEqual(['18:00', true])
        })

        it('finds out that its date was saved before saying that it has passed', async () => {
          await open(dropDetail({ releaseAt: null, status: 'undated' }))
          await field('Jour').setValue('2026-12-18')
          await loseAnswer()
          comesOut()
          await save()
          expect(sent()).toHaveLength(1)
          // Nothing was typed since: what was sent is what is saved
          expect(notice()).toBe('Modifications enregistrées.')
          expect(wrapper.get('.head .status').text()).toBe('En cours')
        })

        it('looks again too when the lost save arrives very late', async () => {
          await open()
          await field('Nom').setValue('Premier essai')
          vi.setSystemTime(new Date('2026-12-18T16:50:00Z'))
          let late!: Body
          api[put] = (body) => {
            late = body
            throw new TypeError('Failed to fetch')
          }
          await save()
          await button('Retirer Hoodie 1').trigger('click')
          await reply('Retirer')
          // The page reads the drop and doesn't find its save; then that one arrives, the drop comes out, and the second try is refused
          api[put] = () => {
            strict(late)
            comesOut()
            return json(409, { reason: 'changed' })
          }
          await save()
          expect(sent()).toHaveLength(2)
          expect(notice()).toBe(OUT)
          expect(row(1).text()).toContain(PUT_BACK)
        })
      })

      it('says so once, keeps the changes except the date, then saves them', async () => {
        await open()
        await field('Nom').setValue('Nouveau nom')
        await field('Jour').setValue('2026-12-25')
        await button('Retirer Hoodie 3').trigger('click')
        stored = released()
        api[put] = refuse({ reason: 'out' })
        await save()
        expect(notice()).toBe('Le drop est sorti pendant ce temps. Vérifie tes changements, puis enregistre à nouveau.')
        expect(field('Nom').element.value).toBe('Nouveau nom')
        expect(names()).toEqual(['Hoodie 1', 'Hoodie 2'])
        expect([field('Jour').element.value, field('Jour').element.disabled]).toEqual(['2026-12-18', true])
        expect(wrapper.get('.head .status').text()).toBe('En cours')
        api[put] = saved
        await save()
        expect(sent().at(-1)).toMatchObject({ out: true, version: 4, name: 'Nouveau nom', releaseAt: '2026-12-18T17:00:00.000Z', productIds: [uuid(1), uuid(2)] })
        expect(notice()).toBe('Modifications enregistrées.')
      })

      it('says that a colleague changed it when both happened', async () => {
        await open()
        await field('Nom').setValue('Le mien')
        stored = { ...released(), version: 5 }
        api[put] = refuse({ reason: 'out' })
        await save()
        expect(notice()).toContain("Quelqu'un a modifié ce drop pendant ce temps.")
      })

      it('is not deleted', async () => {
        await open()
        stored = released()
        api[`DELETE /admin/drops/${DROP_ID}`] = refuse({ reason: 'out' })
        await button('Supprimer ce drop').trigger('click')
        await reply('Supprimer')
        expect(notice()).toContain('Le drop est sorti pendant ce temps.')
        expect(wrapper.text()).not.toContain('Supprimer ce drop')
        expect(router.currentRoute.value.path).toBe(`/drops/${DROP_ID}`)
      })
    })
  })
})
