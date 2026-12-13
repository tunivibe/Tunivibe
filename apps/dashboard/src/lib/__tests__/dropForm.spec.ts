import type { DropDetail, DropListItem, ProductListItem } from '@tunivibe/schemas'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addHoodies,
  afterDropSave,
  afterRelease,
  chooseDay,
  chooseHour,
  dropBodyOf,
  dropErrorsOf,
  dropFormOf,
  isDropChanged,
  isWaiting,
  moveHoodie,
  newDropForm,
  onHome,
  questionToAdd,
  questionToHide,
  questionToRelease,
  questionToRemove,
  releaseSentence,
  removeHoodie,
  rowStatus,
  shownWithout,
  warningsOf,
  type DropForm,
} from '../dropForm'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ID = uuid(9)
const SAVE = uuid(99)
const NOW = new Date('2026-12-08T10:00:00Z')
const RELEASE = '2026-12-18T17:00:00.000Z'

const hoodie = (n: number, overrides: Partial<ProductListItem> = {}): ProductListItem => ({
  id: uuid(n), name: `Hoodie ${n}`, line: null, audience: 'unisex', priceMillimes: 89000, status: 'ready', photo: null,
  stock: [{ size: 'm', total: 5, state: 'ok' }], drop: null, ...overrides,
})
const noStock: ProductListItem['stock'] = [{ size: 'm', total: 0, state: 'out' }]
const draft = (n: number) => hoodie(n, { status: 'draft' })
const empty = (n: number) => hoodie(n, { stock: noStock })
const onSale = (n: number) => hoodie(n, { status: 'live' })

const detail = (overrides: Partial<DropDetail> = {}): DropDetail => ({
  id: ID, name: 'Drop 002', introFr: 'La nuit.', introEn: '', releaseAt: RELEASE, announced: false, version: 4, recentSaveIds: [],
  status: 'planned', outAt: null, hoodies: [hoodie(1), hoodie(2)], ...overrides,
})
const waiting = (overrides: Partial<DropDetail> = {}) => detail({ status: 'waiting', releaseAt: '2026-12-07T17:00:00.000Z', hoodies: [draft(1)], ...overrides })
const out = (overrides: Partial<DropDetail> = {}) =>
  detail({ status: 'live', releaseAt: '2026-12-04T17:00:00.000Z', outAt: '2026-12-04T17:00:00.000Z', hoodies: [onSale(1), onSale(2)], ...overrides })
const other = (overrides: Partial<DropListItem> = {}): DropListItem => ({
  id: uuid(70), name: 'Drop 001', introFr: '', releaseAt: '2026-12-01T17:00:00.000Z', outAt: '2026-12-01T17:00:00.000Z', announced: false,
  status: 'live', hoodies: 3, drafts: 0, piecesSold: 0, piecesLeft: 0, ...overrides,
})

describe('the state of the drop form', () => {
  let base: DropDetail
  let form: DropForm
  const withHoodies = (...hoodies: ProductListItem[]): DropForm => ({ ...form, hoodies })

  beforeEach(() => {
    base = detail()
    form = dropFormOf(base)
  })

  it('starts empty, and unchanged', () => {
    const fresh = newDropForm(ID)
    expect(fresh).toEqual({ id: ID, name: '', introFr: '', introEn: '', day: '', hour: '', unreadable: false, announced: false, hoodies: [], hides: [], releases: false, putBack: [] })
    expect(isDropChanged(fresh, null)).toBe(false)
    fresh.name = 'Drop 003'
    expect(isDropChanged(fresh, null)).toBe(true)
  })

  it('shows a drop in Tunisian time, and notices each change', () => {
    expect(form).toMatchObject({ name: 'Drop 002', introFr: 'La nuit.', day: '2026-12-18', hour: '18:00', announced: false })
    expect(isDropChanged(form, base)).toBe(false)
    const changes: Partial<DropForm>[] = [
      { name: 'Autre' }, { introFr: '' }, { introEn: 'Night.' }, { day: '2026-12-19' }, { hour: '19:00' }, { day: '', hour: '' },
      { day: '', unreadable: true }, { announced: true }, { hoodies: [hoodie(2), hoodie(1)] }, { hoodies: [hoodie(1)] },
    ]
    for (const change of changes) expect([change, isDropChanged({ ...form, ...change }, base)]).toEqual([change, true])
    for (const same of [{ name: ' Drop 002 ' }, { hides: [uuid(1)] }]) expect(isDropChanged({ ...form, ...same }, base)).toBe(false)
  })

  describe('the date', () => {
    it('proposes 18:00 with the first day, and keeps an hour already chosen', () => {
      const fresh = newDropForm(ID)
      chooseDay(fresh, '2026-12-18')
      expect([fresh.day, fresh.hour]).toEqual(['2026-12-18', '18:00'])
      fresh.hour = '20:30'
      chooseDay(fresh, '2026-12-19')
      expect([fresh.day, fresh.hour]).toEqual(['2026-12-19', '20:30'])
      chooseDay(fresh, '')
      expect([fresh.day, fresh.hour]).toEqual(['', ''])
    })

    it('keeps the hour while a day is being typed', () => {
      form.hour = '20:30'
      chooseDay(form, '', true)
      expect([form.day, form.hour]).toEqual(['', '20:30'])
      chooseDay(form, '2026-12-20')
      expect([form.day, form.hour]).toEqual(['2026-12-20', '20:30'])
    })

    it('says what is wrong with it', () => {
      const error = (change: Partial<DropForm>, on: DropDetail | null = base) => dropErrorsOf({ ...form, ...change }, on, NOW).releaseAt
      expect(error({})).toBeUndefined()
      expect(error({ day: '', hour: '' })).toBeUndefined()
      expect(error({ day: '', unreadable: true })).toBe('Cette date est incomplète.')
      expect(error({ day: '', hour: '', unreadable: true })).toBe('Cette date est incomplète.')
      expect(error({ day: '22026-12-18' })).toBe('Cette date est incomplète.')
      expect(error({ hour: '' })).toBe("Choisis aussi l'heure.")
      expect(error({ day: '' })).toBe('Choisis aussi le jour.')
      expect(error({ day: '2026-12-08', hour: '10:59' })).toBe('Choisis une date à venir.')
      expect(error({ day: '2026-12-08', hour: '11:00' })).toBe('Choisis une date à venir.')
      expect(error({ day: '2026-12-08', hour: '11:01' })).toBeUndefined()
    })

    it('leaves a date that has passed alone when it was already there', () => {
      const late = waiting()
      expect(dropErrorsOf(dropFormOf(late), late, NOW)).toEqual({})
      const sorti = out()
      expect(dropErrorsOf(dropFormOf(sorti), sorti, NOW)).toEqual({})
    })

    it('needs one to announce the drop, but says one thing at a time', () => {
      expect(dropErrorsOf({ ...form, day: '', hour: '', announced: true }, base, NOW)).toEqual({ announced: "Choisis d'abord une date." })
      expect(dropErrorsOf({ ...form, hour: '', announced: true }, base, NOW)).toEqual({ releaseAt: "Choisis aussi l'heure." })
    })

    it('is said in words, with the drop that ends then', () => {
      const sentence = (others: DropListItem[], change: Partial<DropForm> = {}) => releaseSentence({ ...form, ...change }, base, others, NOW)
      expect(sentence([])).toBe('Vendredi 18 décembre à 18:00, dans 10 jours.')
      expect(sentence([other()])).toBe('Vendredi 18 décembre à 18:00, dans 10 jours. Drop 001 se termine à ce moment.')
      const between = other({ id: uuid(71), name: 'Drop 1bis', status: 'planned', outAt: null, releaseAt: '2026-12-12T17:00:00.000Z' })
      expect(sentence([between, other()])).toContain('Drop 1bis se termine à ce moment.')
      // It would never come out, or comes out later
      expect(sentence([{ ...between, drafts: 3 }, other()])).toContain('Drop 001 se termine')
      expect(sentence([{ ...between, releaseAt: '2026-12-20T17:00:00.000Z' }, other()])).toContain('Drop 001 se termine')
      // Nothing to come out: nothing ends
      expect(sentence([other()], { hoodies: [draft(1)] })).toBe('Vendredi 18 décembre à 18:00, dans 10 jours.')
      expect(sentence([other()], { day: '', hour: '' })).toBe('Tu peux choisir la date plus tard.')
      expect(sentence([other()], { day: '', unreadable: true })).toBe('')
    })

    it('becomes the moment of the release once out', () => {
      const late = out({ outAt: '2026-12-05T09:42:10.000Z' })
      expect(releaseSentence(dropFormOf(late), late, [], NOW)).toBe('Sorti samedi 5 décembre à 10:42.')
    })
  })

  describe('what is sent', () => {
    it('creates with the id, and updates with the version and what it knew of the release', () => {
      form = { ...newDropForm(ID), name: ' Drop 003 ', day: '2026-12-31', hour: '00:30', hoodies: [onSale(3), draft(4)], hides: [uuid(3), uuid(5)] }
      expect(dropBodyOf(form, null, SAVE)).toEqual({
        id: ID, saveId: SAVE, name: 'Drop 003', introFr: '', introEn: '', releaseAt: '2026-12-30T23:30:00.000Z', announced: false,
        productIds: [uuid(3), uuid(4)], hides: [uuid(3)],
      })
      expect(dropBodyOf(dropFormOf(base), base, SAVE)).toEqual({
        version: 4, out: false, saveId: SAVE, name: 'Drop 002', introFr: 'La nuit.', introEn: '', releaseAt: RELEASE, announced: false,
        productIds: [uuid(1), uuid(2)], hides: [],
      })
      const sorti = out()
      expect(dropBodyOf(dropFormOf(sorti), sorti, SAVE)).toMatchObject({ out: true, releaseAt: sorti.releaseAt })
      expect(dropBodyOf({ ...form, day: '', hour: '' }, null, SAVE).releaseAt).toBeNull()
    })

    it('needs a name', () => expect(dropErrorsOf({ ...form, name: ' ' }, base, NOW)).toEqual({ name: 'Indique un nom.' }))
  })

  describe('its hoodies', () => {
    it('are added at the end, moved and removed', () => {
      addHoodies(form, [hoodie(3), onSale(4)], [uuid(4)])
      moveHoodie(form, 3, 0)
      expect(form.hoodies.map((one) => one.id)).toEqual([uuid(4), uuid(1), uuid(2), uuid(3)])
      expect(form.hides).toEqual([uuid(4)])
      removeHoodie(form, uuid(4))
      expect(form.hoodies.map((one) => one.id)).toEqual([uuid(1), uuid(2), uuid(3)])
      expect(form.hides).toEqual([])
      addHoodies(form, [hoodie(3)])
      expect(form.hoodies).toHaveLength(3)
    })

    it('are on the home page when they are among the first four online, even without stock', () => {
      expect(onHome(withHoodies(draft(1), empty(2), hoodie(3), hoodie(4), draft(5), hoodie(6), hoodie(7)))).toEqual([2, 3, 4, 6].map(uuid))
    })

    it('have a state of their own', () => {
      expect([hoodie(1), empty(1), onSale(1), draft(1)].map((one) => rowStatus(one, false))).toEqual(['ready', 'noStock', 'ready', 'draft'])
      expect([onSale(1), hoodie(1, { status: 'soldOut', stock: noStock }), hoodie(1), draft(1)].map((one) => rowStatus(one, true))).toEqual(['live', 'soldOut', 'live', 'draft'])
    })

    it('warn before a release that would miss some of them', () => {
      expect(warningsOf(withHoodies(hoodie(1), hoodie(2)), base, NOW)).toEqual([])
      expect(warningsOf(withHoodies(hoodie(1), draft(2)), base, NOW)).toEqual(['1 hoodie est encore en brouillon : il ne sortira pas avec le drop.'])
      expect(warningsOf(withHoodies(hoodie(1), draft(2), draft(3)), base, NOW)).toEqual(['2 hoodies sont encore en brouillon : ils ne sortiront pas avec le drop.'])
      expect(warningsOf(withHoodies(hoodie(1), empty(2)), base, NOW)).toEqual(["1 hoodie n'a pas de stock : il sortira épuisé."])
      expect(warningsOf(withHoodies(draft(1), empty(2), empty(3)), base, NOW)).toEqual([
        '1 hoodie est encore en brouillon : il ne sortira pas avec le drop.',
        "2 hoodies n'ont pas de stock : ils sortiront épuisés.",
      ])
      for (const none of [withHoodies(draft(1)), withHoodies()]) expect(warningsOf(none, base, NOW)).toEqual(["Aucun hoodie n'est en ligne : le drop ne sortira pas."])
    })

    it('warn about nothing without a date, nor once out', () => {
      expect(warningsOf({ ...withHoodies(draft(1)), day: '', hour: '' }, base, NOW)).toEqual([])
      expect(warningsOf(withHoodies(draft(1)), out(), NOW)).toEqual([])
    })

    it('say when the time has passed with nothing online', () => {
      const late = waiting()
      const lateForm = dropFormOf(late)
      const passed = "L'heure est passée, mais aucun hoodie n'est en ligne. Mets-en un en ligne, ou choisis une autre date."
      expect(isWaiting(lateForm, late, NOW)).toBe(true)
      expect(warningsOf(lateForm, late, NOW)).toEqual([passed])
      lateForm.day = '2026-12-20'
      expect(isWaiting(lateForm, late, NOW)).toBe(false)
      expect(warningsOf(lateForm, late, NOW)).toEqual(["Aucun hoodie n'est en ligne : le drop ne sortira pas."])
    })
  })

  describe('asking first', () => {
    const hide = { text: "Il sera caché jusqu'à la sortie du drop.", confirm: 'Ajouter quand même' }

    it('asks before hiding what is on sale', () => {
      expect(questionToAdd(form, base, [hoodie(3), draft(4)], [], NOW)).toBeNull()
      expect(questionToAdd(form, base, [onSale(3), draft(4)], [], NOW)).toEqual({ title: 'Hoodie 3 est en vente.', ...hide, hides: [uuid(3)] })
      const soldOut = hoodie(5, { status: 'soldOut', stock: noStock })
      const many = { title: '2 hoodies sont en vente.', text: "Ils seront cachés jusqu'à la sortie du drop.", confirm: 'Ajouter quand même', hides: [uuid(3), uuid(5)] }
      expect(questionToAdd(form, base, [onSale(3), soldOut], [], NOW)).toEqual(many)
      expect(questionToHide([onSale(3), soldOut])).toEqual(many)
      expect(questionToAdd(newDropForm(ID), null, [onSale(3)], [], NOW)).toMatchObject({ hides: [uuid(3)] })
    })

    it('asks nothing once the drop is out', () => {
      const sorti = out()
      expect(questionToAdd(dropFormOf(sorti), sorti, [onSale(3)], [], NOW)).toBeNull()
    })

    it('asks before bringing out a drop whose time has passed', () => {
      const late = waiting()
      const lateForm = dropFormOf(late)
      expect(questionToAdd(lateForm, late, [onSale(3)], [other()], NOW)).toEqual({
        title: "Drop 002 sortira dès l'enregistrement, et Drop 001 se terminera.", confirm: 'Sortir maintenant', hides: [], releases: true,
      })
      expect(questionToAdd(lateForm, late, [onSale(3)], [], NOW)).toMatchObject({ title: "Drop 002 sortira dès l'enregistrement." })
      expect(questionToAdd(lateForm, late, [draft(3)], [other()], NOW)).toBeNull()
      // Agreed already
      addHoodies(lateForm, [onSale(3)])
      lateForm.releases = true
      expect(questionToAdd(lateForm, late, [onSale(4)], [other()], NOW)).toBeNull()
      // With a new date, it no longer comes out at once: the hoodie would be hidden
      lateForm.day = '2026-12-20'
      expect(questionToAdd(lateForm, late, [onSale(4)], [other()], NOW)).toMatchObject({ hides: [uuid(4)] })
    })

    it('asks before the save that brings the drop out, unless that was agreed', () => {
      const after = new Date('2026-12-18T17:05:00Z')
      const release = { title: "Drop 002 sortira dès l'enregistrement, et Drop 001 se terminera.", confirm: 'Sortir maintenant', hides: [], releases: true }
      const empty = detail({ hoodies: [draft(1)] })
      const emptyForm = dropFormOf(empty)
      addHoodies(emptyForm, [onSale(3)], [uuid(3)])
      expect(questionToRelease(emptyForm, empty, [other()], NOW)).toBeNull()
      expect(questionToRelease(emptyForm, empty, [other()], after)).toEqual(release)
      emptyForm.releases = true
      expect(questionToRelease(emptyForm, empty, [other()], after)).toBeNull()
      // Another date is another decision
      chooseHour(emptyForm, '19:00')
      chooseHour(emptyForm, '18:00')
      expect(questionToRelease(emptyForm, empty, [other()], after)).toEqual(release)
      emptyForm.releases = true
      chooseDay(emptyForm, '2026-12-18')
      expect(emptyForm.releases).toBe(false)
      // Nothing to bring out; or out already, with what it had
      expect(questionToRelease(dropFormOf(empty), empty, [other()], after)).toBeNull()
      expect(questionToRelease(form, base, [other()], after)).toBeNull()
      expect(questionToRelease(dropFormOf(out()), out(), [other()], after)).toBeNull()
    })

    it('asks before removing a ready hoodie, but not a draft', () => {
      expect(questionToRemove(form, base, hoodie(1), [])).toEqual({ title: 'Retirer Hoodie 1 ?', text: 'Il repassera en brouillon, pour ne pas être en vente tout de suite.' })
      const drafts = detail({ hoodies: [draft(1)] })
      expect(questionToRemove(dropFormOf(drafts), drafts, draft(1), [])).toBeNull()
    })

    it('does not ask for a hoodie that was only just added, nor to put back one just removed', () => {
      addHoodies(form, [onSale(3)], [uuid(3)])
      expect(questionToRemove(form, base, onSale(3), [])).toBeNull()
      removeHoodie(form, uuid(1))
      const still = hoodie(1, { drop: { id: ID, name: 'Drop 002', releaseAt: RELEASE, state: 'planned' } })
      expect(questionToAdd(form, base, [still], [], NOW)).toBeNull()
    })

    it('asks before removing the last one online of the drop the store shows', () => {
      const sorti = out({ hoodies: [onSale(1), draft(2)] })
      const sortiForm = dropFormOf(sorti)
      const previous = other({ status: 'ended' })
      expect(questionToRemove(sortiForm, sorti, onSale(1), [previous])).toEqual({
        title: 'Retirer Hoodie 1 ?', text: "C'est le dernier hoodie en ligne de Drop 002. La boutique montrera de nouveau Drop 001.",
      })
      expect(questionToRemove(sortiForm, sorti, onSale(1), [])).toMatchObject({ text: "C'est le dernier hoodie en ligne de Drop 002. La boutique ne montrera plus de drop." })
      expect(questionToRemove(sortiForm, sorti, draft(2), [previous])).toBeNull()
      const two = out()
      expect(questionToRemove(dropFormOf(two), two, onSale(1), [previous])).toBeNull()
      const ended = out({ status: 'ended', hoodies: [onSale(1)] })
      expect(questionToRemove(dropFormOf(ended), ended, onSale(1), [previous])).toBeNull()
    })

    it('knows which drop the store shows without this one', () => {
      const older = other({ id: uuid(71), name: 'Drop 000', outAt: '2026-11-01T17:00:00.000Z', status: 'ended' })
      const planned = other({ id: uuid(72), name: 'Drop 003', outAt: null, status: 'planned' })
      const self = other({ id: ID, name: 'Drop 002', outAt: '2026-12-07T17:00:00.000Z' })
      expect(shownWithout(ID, [planned, self, other(), older])).toBe('Drop 001')
      expect(shownWithout(ID, [self, other({ drafts: 3 }), older])).toBe('Drop 000')
      expect(shownWithout(ID, [self, planned])).toBeNull()
    })
  })

  describe('after saving', () => {
    it('goes on from the saved drop', () => {
      const saved = detail({ version: 5, hoodies: [hoodie(2), hoodie(1)] })
      expect(afterDropSave(form, dropFormOf(base), saved, base)).toEqual({ form: dropFormOf(saved), base: saved })
    })

    it('keeps what was typed while saving', () => {
      addHoodies(form, [onSale(3)], [uuid(3)])
      const sent = JSON.parse(JSON.stringify(form)) as DropForm
      form.name = 'Tapé après'
      addHoodies(form, [onSale(4)], [uuid(4)])
      const next = afterDropSave(form, sent, detail({ version: 5, hoodies: [hoodie(1), hoodie(2), hoodie(3)] }), base)
      expect(next.form).toMatchObject({ name: 'Tapé après', introFr: 'La nuit.', hides: [uuid(4)] })
      expect(next.form.hoodies.map((one) => [one.id, one.status])).toEqual([[uuid(1), 'ready'], [uuid(2), 'ready'], [uuid(3), 'ready'], [uuid(4), 'live']])
      expect(next.base.version).toBe(5)
      expect(isDropChanged(next.form, next.base)).toBe(true)
    })

    it('keeps everything but the date when the drop came out meanwhile', () => {
      form = { ...form, name: 'Autre nom', day: '2026-12-25', hour: '20:00', unreadable: true, announced: true, hoodies: [hoodie(2), draft(3)] }
      const found = out({ hoodies: [draft(1), onSale(2)] })
      const next = afterRelease(form, found)
      expect(next).toMatchObject({ name: 'Autre nom', day: '2026-12-04', hour: '18:00', unreadable: false, announced: false })
      expect(next.hoodies.map((one) => [one.id, one.status])).toEqual([[uuid(2), 'live'], [uuid(3), 'draft']])
      expect(next.putBack).toEqual([])
    })

    it('puts back the ones that would stay on sale, where they were', () => {
      const found = out({ hoodies: [onSale(1), draft(2), onSale(3), onSale(4)] })
      const next = afterRelease({ ...form, hoodies: [hoodie(4), draft(5)] }, found)
      expect(next.hoodies.map((one) => one.id)).toEqual([1, 4, 3, 5].map(uuid))
      expect(next.putBack).toEqual([uuid(1), uuid(3)])
      expect(isDropChanged(next, found)).toBe(true)
      removeHoodie(next, uuid(1))
      expect(next.putBack).toEqual([uuid(3)])
    })

    it('does the same when the save itself brought the drop out, but not once it was known', () => {
      const late = waiting({ hoodies: [onSale(1), draft(2)] })
      const lateForm = { ...dropFormOf(late), name: 'Tapé après', hour: '23:00', hoodies: [draft(2)] }
      const found = out({ hoodies: [onSale(1), draft(2)] })
      const released = afterDropSave(lateForm, dropFormOf(late), found, late).form
      expect(released).toMatchObject({ name: 'Tapé après', hour: '18:00', putBack: [uuid(1)] })
      const known = afterDropSave({ ...dropFormOf(found), hoodies: [draft(2)] }, dropFormOf(found), found, found).form
      expect([known.hoodies.map((one) => one.id), known.putBack]).toEqual([[uuid(2)], []])
    })
  })
})
