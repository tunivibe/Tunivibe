import type { ColourDto, PhotoDto, ProductDetail, UpdateProductInput } from '@tunivibe/schemas'
import { flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { Router } from 'vue-router'
import SideMenu from '@/layout/SideMenu.vue'
import PhoneBars from '@/layout/PhoneBars.vue'
import { PLUS_OPEN } from '@/layout/plusPanel'
import { useSessionStore } from '@/stores/session'
import { installDialog } from '@/test-utils/dialog'
import { json, mountAt } from '@/test-utils/mountPage'
import { signedInPinia } from '@/test-utils/session'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ID = uuid(9)
const noir: ColourDto = { id: uuid(1), nameFr: 'Noir', nameEn: 'Black', hex: '#0B0B0B', usedBy: 1 }
const blanc: ColourDto = { id: uuid(2), nameFr: 'Blanc', nameEn: 'White', hex: '#FFFFFF', usedBy: 1 }
const gris: ColourDto = { id: uuid(3), nameFr: 'Gris', nameEn: 'Grey', hex: '#8A8A8E', usedBy: 0 }
const photo = (n: number): PhotoDto => ({ id: uuid(100 + n), width: 1200, height: 1600, urls: { small: `http://x/s${n}`, medium: `http://x/m${n}`, large: `http://x/l${n}` } })
const refOf = ({ usedBy: _usedBy, ...ref }: ColourDto) => ref

const detail = (overrides: Partial<ProductDetail> = {}): ProductDetail => ({
  id: ID, name: 'Nuit', slug: 'nuit', priceMillimes: 89500, audience: 'men', status: 'live', line: 'Ma phrase', lineSource: 'La rue',
  summary: 'Court.', description: '', fit: '', care: '', sizes: ['s', 'm'], version: 4, recentSaveIds: [], firstLiveAt: '2026-12-06T10:00:00.000Z', drop: null,
  colours: [
    { colour: refOf(noir), photos: [photo(1), photo(2)], stock: { s: 7, m: 8 }, toSend: {} },
    { colour: refOf(blanc), photos: [photo(3)], stock: { s: 0, m: 9 }, toSend: {} },
  ],
  ...overrides,
})

beforeAll(installDialog)

describe('HoodieView', () => {
  type Answer = (body: UpdateProductInput & { id: string }) => Response | Promise<Response>
  let api: Record<string, Answer>
  let calls: { what: string; body: UpdateProductInput & { id: string } }[]
  let wrapper: VueWrapper
  let router: Router
  let uploads: ((file: File) => Response | Promise<Response>) | null

  /** Saves like the API does: the content comes back, with a new version. */
  const saved = (body: UpdateProductInput & { id: string }, rest: Partial<ProductDetail> = {}) => {
    const { stock: _stock, saveId, colours: _colours, ...content } = body
    return json(200, detail({ ...content, id: ID, version: (body.version ?? 0) + 1, recentSaveIds: [saveId], ...rest }))
  }

  beforeEach(() => {
    calls = []
    uploads = null
    api = {
      [`GET /admin/products/${ID}`]: () => json(200, detail()),
      [`PUT /admin/products/${ID}`]: (body) => saved(body),
      'GET /admin/colours': () => json(200, [blanc, gris, noir]),
    }
    vi.stubGlobal(
      'fetch',
      vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
        const what = `${init?.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/api/, '')}`
        if (init?.body instanceof FormData) {
          calls.push({ what, body: {} as never })
          return uploads!(init.body.get('photo') as File)
        }
        const body = init?.body ? JSON.parse(String(init.body)) : undefined
        calls.push({ what, body })
        return api[what]?.(body) ?? json(404)
      }),
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    wrapper?.unmount()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function open(path = `/hoodies/${ID}`) {
    ;({ wrapper, router } = await mountAt(path, signedInPinia()))
    await vi.waitFor(() => expect(wrapper.find('.hoodie, .hoodie__gone').exists()).toBe(true))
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
  const blockOf = (name: string) => wrapper.findAll('.colour').find((one) => one.get('.colour__name').text() === name)!
  const stock = (colour: string, size: string) => wrapper.get<HTMLInputElement>(`input[aria-label="${colour}, taille ${size}"]`)
  const option = (label: string) => wrapper.findAll('.choice__option').find((one) => one.text() === label)!.get<HTMLInputElement>('input')
  const question = () => wrapper.get<HTMLDialogElement>('dialog.confirm')
  const save = async () => {
    await button('Enregistrer').trigger('click')
    await flushPromises()
  }
  const puts = () => calls.filter((call) => call.what.startsWith('PUT') || call.what === 'POST /admin/products')

  describe('opening', () => {
    it('starts a new hoodie with the usual choices', async () => {
      await open('/hoodies/nouveau')
      expect(wrapper.get('h1').text()).toContain('Nouveau hoodie')
      expect(option('Mixte').element.checked).toBe(true)
      expect(['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((size) => option(size).element.checked)).toEqual([false, true, true, true, true, false])
      expect(option('Brouillon').element.checked).toBe(true)
      expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('false')
      expect(wrapper.text()).not.toContain('Supprimer ce hoodie')
    })

    it('shows the pieces to send beside the stock', async () => {
      api[`GET /admin/products/${ID}`] = () =>
        json(200, detail({ colours: [{ colour: refOf(noir), photos: [photo(1)], stock: { s: 7, m: 8 }, toSend: { m: 3 } }, { colour: refOf(blanc), photos: [photo(3)], stock: { s: 0, m: 9 }, toSend: {} }] }))
      await open()
      expect(blockOf('Noir').text()).toContain('+ 3 à envoyer')
      expect(blockOf('Noir').findAll('.pieces__to-send')).toHaveLength(1)
      expect(blockOf('Blanc').text()).not.toContain('à envoyer')
    })

    it('shows an existing hoodie', async () => {
      await open()
      expect(wrapper.get('h1').text()).toContain('Nuit')
      expect(field('Nom').element.value).toBe('Nuit')
      expect(field('Prix en TND').element.value).toBe('89,500')
      expect(field('La phrase imprimée').element.value).toBe('Ma phrase')
      expect(stock('Noir', 'M').element.value).toBe('8')
      expect(wrapper.text()).toContain('En ligne depuis le 6 décembre 2026.')
      expect(blockOf('Noir').findAll('.photo--ready')).toHaveLength(2)
      expect(wrapper.findAll('.photo__main').map((badge) => badge.text())).toEqual(['Principale'])
      expect(blockOf('Blanc').text()).toContain('Épuisé')
    })

    describe('its drop', () => {
      const drop = { id: uuid(50), name: 'Drop 002', releaseAt: '2026-12-18T17:00:00.000Z', state: 'planned' } as const
      const openIn = async (overrides: Partial<ProductDetail>) => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-08T10:00:00Z') })
        api[`GET /admin/products/${ID}`] = () => json(200, detail(overrides))
        await open()
      }
      const block = () => wrapper.get('section[aria-labelledby="hoodie-drop"]')
      const status = () => wrapper.get('.head .status').text()
      const note = () => wrapper.get('.status-note').text()

      it('says when there is none', async () => {
        await openIn({ drop: null })
        expect(block().text()).toContain("Aucun drop. Il est en vente dès qu'il est en ligne.")
        expect(block().find('a').exists()).toBe(false)
        expect(note()).toBe('Les clients peuvent le voir.')
      })

      it('is ready, and hidden, until the drop comes out', async () => {
        await openIn({ drop })
        expect(block().text()).toContain('Sort avec Drop 002, vendredi 18 décembre à 18:00.')
        expect(block().get('a').attributes('href')).toBe(`/drops/${drop.id}`)
        expect(status()).toBe('Prêt')
        expect(note()).toBe("Caché jusqu'à la sortie du drop.")
        // It was online before it joined the drop, but it isn't any more
        expect(wrapper.text()).not.toContain('En ligne depuis')
        await option('Brouillon').setValue(true)
        expect(note()).toBe('Un brouillon est caché des clients.')
      })

      it('says when the drop has no date yet', async () => {
        await openIn({ drop: { ...drop, releaseAt: null } })
        expect(block().text()).toContain("Sort avec Drop 002, sans date pour l'instant.")
      })

      it('says when the drop is out', async () => {
        await openIn({ drop: { ...drop, state: 'out' } })
        expect(block().text()).toContain('Sorti avec Drop 002.')
        expect(status()).toBe('En ligne')
        expect(note()).toBe('Les clients peuvent le voir.')
        expect(wrapper.text()).toContain('En ligne depuis le 6 décembre 2026.')
      })

      it('no longer says "hidden" when the time of the drop passes while the page is open', async () => {
        await openIn({ status: 'draft', drop })
        await option('En ligne').setValue(true)
        expect(note()).toBe("Caché jusqu'à la sortie du drop.")
        vi.setSystemTime(new Date('2026-12-18T17:05:00Z'))
        document.dispatchEvent(new Event('visibilitychange'))
        await flushPromises()
        expect(note()).toBe("L'heure de Drop 002 est passée : ce hoodie sera en vente dès l'enregistrement.")
      })

      it('warns that going online brings out a drop whose time has passed', async () => {
        await openIn({ status: 'draft', drop: { ...drop, state: 'waiting' } })
        expect(block().text()).toContain("L'heure de Drop 002 est passée. Il sortira dès qu'un de ses hoodies sera en ligne.")
        await option('En ligne').setValue(true)
        expect(note()).toBe("Drop 002 sortira dès l'enregistrement.")
        expect(puts()).toEqual([])
      })
    })

    it('says when the hoodie no longer exists', async () => {
      for (const path of [`/hoodies/${uuid(77)}`, '/hoodies/pas-un-id']) {
        await open(path)
        expect(wrapper.text()).toContain("Ce hoodie n'existe plus.")
        expect(wrapper.find('a[href="/hoodies"]').exists()).toBe(true)
        wrapper.unmount()
      }
    })
  })

  describe('saving', () => {
    it('creates a hoodie once, and stays on it', async () => {
      let created!: UpdateProductInput & { id: string }
      api['POST /admin/products'] = (body) => {
        created = body
        return json(201, detail({ id: body.id, name: body.name, status: 'draft', version: 1, colours: [], recentSaveIds: [body.saveId] }))
      }
      await open('/hoodies/nouveau')
      await field('Nom').setValue('Jour')
      void button('Enregistrer').trigger('click')
      void button('Enregistrer').trigger('click')
      await vi.waitFor(() => expect(wrapper.text()).toContain('Modifications enregistrées.'))
      expect(puts()).toHaveLength(1)
      expect(created).toMatchObject({ name: 'Jour', status: 'draft', line: null, stock: [] })
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/hoodies/${created.id}`))
      expect(calls.filter((call) => call.what.startsWith('GET /admin/products'))).toHaveLength(0)
      expect(wrapper.get('h1').text()).toContain('Jour')
    })

    it('sends the version and only the numbers that changed', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      await stock('Noir', 'M').setValue('20')
      await save()
      expect(puts()[0]!.body).toMatchObject({ version: 4, name: 'Autre nom', stock: [{ colourId: noir.id, size: 'm', was: 8, now: 20 }] })
      expect(wrapper.get('[role="status"]').text()).toBe('Modifications enregistrées.')
      // The next save starts from the new version
      await field('Nom').setValue('Encore un')
      await save()
      expect(puts()[1]!.body).toMatchObject({ version: 5 })
    })

    it('says everything that is missing before going online, and goes to the first one', async () => {
      await open('/hoodies/nouveau')
      await option('En ligne').setValue()
      await save()
      expect(puts()).toHaveLength(0)
      expect(errorOf(field('Nom'))).toBe('Indique un nom.')
      expect(errorOf(field('Prix en TND'))).toContain('Indique un prix, par exemple 89 ou 89,500.')
      expect(wrapper.text()).toContain('Ajoute au moins une couleur.')
      expect(document.activeElement).toBe(field('Nom').element)
      // Each message goes away once its field is filled in
      await field('Nom').setValue('Jour')
      expect(errorOf(field('Nom'))).toBe('')
      expect(wrapper.get('[role="alert"]').text()).toContain('Il manque encore quelque chose')
    })

    it('names the colour without a photo, and the number that cannot be read', async () => {
      api[`GET /admin/products/${ID}`] = () => json(200, detail({ colours: [{ colour: refOf(noir), photos: [], stock: { s: 1, m: 1 }, toSend: {} }] }))
      await open()
      await stock('Noir', 'S').setValue('')
      await save()
      expect(blockOf('Noir').text()).toContain('Ajoute au moins une photo en Noir.')
      expect(errorOf(stock('Noir', 'S'))).toBe('Indique un nombre, 0 si la taille est épuisée.')
      expect(puts()).toHaveLength(0)
    })
  })

  describe('when something changed meanwhile', () => {
    it('explains a stock that moved, keeps the rest, and can then be saved', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      await stock('Noir', 'M').setValue('20')
      api[`PUT /admin/products/${ID}`] = () => json(409, { reason: 'stock', current: [{ colourId: noir.id, size: 'm', stock: 7 }] })
      await save()
      expect(errorOf(stock('Noir', 'M'))).toBe('Le stock a changé : il en reste 7 en Noir, M. Vérifie ton nombre, puis enregistre à nouveau.')
      expect(document.activeElement).toBe(stock('Noir', 'M').element)
      expect(field('Nom').element.value).toBe('Autre nom')

      api[`PUT /admin/products/${ID}`] = (body) => saved(body)
      await save()
      expect(puts()[1]!.body).toMatchObject({ name: 'Autre nom', stock: [{ size: 'm', was: 7, now: 20 }] })
      expect(wrapper.text()).toContain('Modifications enregistrées.')
    })

    it("offers a colleague's version", async () => {
      await open()
      await field('Nom').setValue('Mon nom')
      api[`PUT /admin/products/${ID}`] = () => json(409, { reason: 'changed' })
      await save()
      expect(wrapper.get('[role="alert"]').text()).toContain('Quelqu\'un a modifié ce hoodie pendant ce temps. Recharge la page pour voir sa version ; tes changements non enregistrés seront perdus.')
      api[`GET /admin/products/${ID}`] = () => json(200, detail({ name: 'Son nom', version: 5 }))
      await button('Recharger').trigger('click')
      await vi.waitFor(() => expect(field('Nom').element.value).toBe('Son nom'))
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    })

    it('names the colour and size orders still need', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      api[`PUT /admin/products/${ID}`] = () => json(409, { reason: 'ordersInProgress', colourIds: [blanc.id], sizes: ['m'] })
      await save()
      expect(wrapper.text()).toContain('Des commandes en cours ont Blanc · taille M : tu pourras les retirer quand elles seront terminées.')
      expect(field('Nom').element.value).toBe('Autre nom')
    })

    it('marks a photo and a colour that no longer exist', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      api[`PUT /admin/products/${ID}`] = () => json(409, { reason: 'missing', photoIds: [photo(2).id], colourIds: [blanc.id] })
      await save()
      expect(blockOf('Noir').text()).toContain("Cette photo n'est plus disponible. Retire-la et ajoute-la à nouveau.")
      expect(blockOf('Noir').findAll('.photo--missing')).toHaveLength(1)
      expect(document.activeElement!.matches('.photos__error')).toBe(true)
      expect(blockOf('Blanc').text()).toContain('Cette couleur a été supprimée de la liste. Retire-la ou crée-la à nouveau.')
      expect(field('Nom').element.value).toBe('Autre nom')
    })

    it('says when the hoodie was deleted', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      api[`PUT /admin/products/${ID}`] = () => json(404)
      await save()
      expect(wrapper.text()).toContain("Ce hoodie n'existe plus.")
    })
  })

  describe('a lost answer', () => {
    const lose = (apply: (body: UpdateProductInput & { id: string }) => void): Answer => (body) => {
      apply(body)
      throw new TypeError('Failed to fetch')
    }

    it('notices that the save had worked, and sends nothing twice', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      api[`PUT /admin/products/${ID}`] = lose((body) => {
        api[`GET /admin/products/${ID}`] = () => json(200, detail({ name: body.name, version: 5, recentSaveIds: [body.saveId] }))
      })
      await save()
      expect(wrapper.get('[role="alert"]').text()).toContain("L'enregistrement a échoué. Vérifie ta connexion et réessaie.")
      await save()
      expect(puts()).toHaveLength(1)
      expect(wrapper.text()).toContain('Modifications enregistrées.')
    })

    it('then sends only what was typed since, and keeps a sale', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      api[`PUT /admin/products/${ID}`] = lose((body) => {
        const sold = [{ colour: refOf(noir), photos: [photo(1), photo(2)], stock: { s: 6, m: 8 }, toSend: {} }, { colour: refOf(blanc), photos: [photo(3)], stock: { s: 0, m: 9 }, toSend: {} }]
        api[`GET /admin/products/${ID}`] = () => json(200, detail({ name: body.name, version: 5, recentSaveIds: [body.saveId], colours: sold }))
      })
      await save()
      await stock('Noir', 'M').setValue('20')
      api[`PUT /admin/products/${ID}`] = (body) => saved(body)
      await save()
      expect(puts()[1]!.body).toMatchObject({ version: 5, name: 'Autre nom', stock: [{ colourId: noir.id, size: 'm', was: 8, now: 20 }] })
      expect(puts()[1]!.body.stock).toHaveLength(1)
    })

    it('sends again a save that never arrived', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      api[`PUT /admin/products/${ID}`] = lose(() => undefined)
      await save()
      api[`PUT /admin/products/${ID}`] = (body) => saved(body)
      await save()
      expect(puts()).toHaveLength(2)
      expect(puts()[1]!.body).toMatchObject({ version: 4, name: 'Autre nom' })
    })

    it("never hides a colleague's change made after it", async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      api[`PUT /admin/products/${ID}`] = lose((body) => {
        api[`GET /admin/products/${ID}`] = () => json(200, detail({ name: 'Le nom du collègue', version: 6, recentSaveIds: [body.saveId, uuid(60)] }))
      })
      await save()
      await save()
      expect(puts()).toHaveLength(1)
      expect(wrapper.get('[role="alert"]').text()).toContain("Quelqu'un a modifié ce hoodie")
    })

    it("nor after a save of stock numbers only, which doesn't change the version", async () => {
      await open()
      await stock('Noir', 'M').setValue('20')
      api[`PUT /admin/products/${ID}`] = lose((body) => {
        api[`GET /admin/products/${ID}`] = () => json(200, detail({ name: 'Le nom du collègue', version: 5, recentSaveIds: [body.saveId, uuid(60)] }))
      })
      await save()
      await stock('Noir', 'S').setValue('3')
      await save()
      expect(puts()).toHaveLength(1)
      expect(wrapper.get('[role="alert"]').text()).toContain("Quelqu'un a modifié ce hoodie")
    })

    it('lets the API notice a sale made before a number was retyped', async () => {
      await open()
      await stock('Noir', 'M').setValue('20')
      api[`PUT /admin/products/${ID}`] = lose((body) => {
        const sold = [{ colour: refOf(noir), photos: [photo(1), photo(2)], stock: { s: 7, m: 15 }, toSend: {} }, { colour: refOf(blanc), photos: [photo(3)], stock: { s: 0, m: 9 }, toSend: {} }]
        api[`GET /admin/products/${ID}`] = () => json(200, detail({ version: 4, recentSaveIds: [body.saveId], colours: sold }))
      })
      await save()
      await stock('Noir', 'M').setValue('25')
      api[`PUT /admin/products/${ID}`] = () => json(409, { reason: 'stock', current: [{ colourId: noir.id, size: 'm', stock: 15 }] })
      await save()
      expect(puts()[1]!.body.stock).toEqual([{ colourId: noir.id, size: 'm', was: 20, now: 25 }])
      expect(errorOf(stock('Noir', 'M'))).toContain('il en reste 15 en Noir, M')
    })

    it('recognises its own save when it arrives very late', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      let first = ''
      api[`PUT /admin/products/${ID}`] = lose((body) => {
        first = body.saveId
      })
      await save()
      // The first try reaches the API after the page checked, just before the second one
      api[`PUT /admin/products/${ID}`] = () => {
        api[`GET /admin/products/${ID}`] = () => json(200, detail({ name: 'Autre nom', version: 5, recentSaveIds: [first] }))
        api[`PUT /admin/products/${ID}`] = (body) => saved(body)
        return json(409, { reason: 'changed' })
      }
      await field('Entretien').setValue('À froid.')
      await save()
      await vi.waitFor(() => expect(wrapper.text()).toContain('Modifications enregistrées.'))
      expect(puts()).toHaveLength(3)
      expect(puts()[2]!.body).toMatchObject({ version: 5, name: 'Autre nom', care: 'À froid.' })
    })

    it('gives up waiting for an answer after 30 seconds', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      api[`PUT /admin/products/${ID}`] = () => new Promise<Response>(() => undefined)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      await button('Enregistrer').trigger('click')
      expect(wrapper.get<HTMLButtonElement>('.save button').element.disabled).toBe(true)
      await vi.advanceTimersByTimeAsync(30_000)
      vi.useRealTimers()
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toContain("L'enregistrement a échoué. Vérifie ta connexion et réessaie.")
      expect(wrapper.get<HTMLButtonElement>('.save button').element.disabled).toBe(false)
    })

    it('reloads a new hoodie that a colleague has already changed', async () => {
      await open('/hoodies/nouveau')
      await field('Nom').setValue('Jour')
      let id = ''
      api['POST /admin/products'] = lose((body) => {
        id = body.id
        api[`GET /admin/products/${id}`] = () => json(200, detail({ id, name: 'Jour (collègue)', version: 2, recentSaveIds: [body.saveId, uuid(60)] }))
      })
      await save()
      await save()
      expect(wrapper.get('[role="alert"]').text()).toContain("Quelqu'un a modifié ce hoodie")
      await button('Recharger').trigger('click')
      await vi.waitFor(() => expect(field('Nom').element.value).toBe('Jour (collègue)'))
      expect(router.currentRoute.value.path).toBe(`/hoodies/${id}`)
    })

    it('never creates a new hoodie twice', async () => {
      await open('/hoodies/nouveau')
      await field('Nom').setValue('Jour')
      api['POST /admin/products'] = lose(() => undefined)
      await save()
      api['POST /admin/products'] = lose((body) => {
        api[`GET /admin/products/${body.id}`] = () => json(200, detail({ id: body.id, name: 'Jour', version: 1, colours: [], recentSaveIds: [body.saveId] }))
      })
      await save()
      expect(puts()).toHaveLength(2)
      expect(puts()[0]!.body.id).toBe(puts()[1]!.body.id)
      await save()
      expect(puts()).toHaveLength(2)
      expect(wrapper.text()).toContain('Modifications enregistrées.')
    })
  })

  describe('leaving', () => {
    const closeTab = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }

    it('asks before losing changes', async () => {
      await open()
      expect(closeTab()).toBe(false)
      await field('Nom').setValue('Autre nom')
      expect(closeTab()).toBe(true)
      await router.push('/hoodies')
      expect(router.currentRoute.value.path).toBe(`/hoodies/${ID}`)
      expect(question().element.open).toBe(true)
      expect(question().text()).toContain('Quitter sans enregistrer ?')
      await button('Annuler', question()).trigger('click')
      expect(field('Nom').element.value).toBe('Autre nom')

      await router.push('/hoodies')
      await button('Quitter', question()).trigger('click')
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/hoodies'))
      expect(closeTab()).toBe(false)
    })

    it('asks nothing without changes', async () => {
      await open()
      await router.push('/hoodies')
      expect(router.currentRoute.value.path).toBe('/hoodies')
    })

    it.each([
      ['the side menu', SideMenu],
      ['the phone menu', PhoneBars],
    ])('asks before signing out from %s', async (_where, menu) => {
      const signedOut = vi.fn<() => Response>(() => json(204))
      api['POST /auth/sign-out'] = signedOut
      const pinia = signedInPinia()
      ;({ wrapper, router } = await mountAt(`/hoodies/${ID}`, pinia))
      await vi.waitFor(() => expect(wrapper.find('.hoodie').exists()).toBe(true))
      const bar = mount(menu, { global: { plugins: [router, pinia], provide: { [PLUS_OPEN as symbol]: ref(false) } }, attachTo: document.body })
      const leave = bar.findAll('button').find((one) => one.text() === 'Se déconnecter')!

      await field('Nom').setValue('Autre nom')
      await leave.trigger('click')
      await flushPromises()
      expect(question().text()).toContain('Quitter sans enregistrer ?')
      await button('Annuler', question()).trigger('click')
      expect(signedOut).not.toHaveBeenCalled()
      expect(useSessionStore().member).not.toBeNull()

      await leave.trigger('click')
      await button('Quitter', question()).trigger('click')
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/connexion'))
      expect(signedOut).toHaveBeenCalledTimes(1)
      bar.unmount()
    })

    it('never holds back someone who was signed out', async () => {
      await open()
      await field('Nom').setValue('Autre nom')
      useSessionStore().forget()
      await router.push('/connexion')
      expect(router.currentRoute.value.path).toBe('/connexion')
    })
  })

  describe('asking first', () => {
    it('before switching off a size that still has pieces', async () => {
      await open()
      await option('M').setValue(false)
      expect(question().text()).toContain('La taille M a encore 17 pièces. La retirer quand même ?')
      expect(option('M').element.checked).toBe(true)
      await button('Annuler', question()).trigger('click')
      expect(option('M').element.checked).toBe(true)
      await option('M').setValue(false)
      await button('Retirer', question()).trigger('click')
      expect(option('M').element.checked).toBe(false)
      expect(wrapper.find('input[aria-label="Noir, taille M"]').exists()).toBe(false)
    })

    it('but not for an empty size', async () => {
      await open()
      await option('XL').setValue(true)
      await option('XL').setValue(false)
      expect(question().element.open).toBe(false)
      expect(option('XL').element.checked).toBe(false)
    })

    it('before removing a colour with photos or pieces', async () => {
      await open()
      await button('Retirer Blanc').trigger('click')
      expect(question().text()).toContain('Retirer Blanc ?')
      await button('Retirer', question()).trigger('click')
      expect(wrapper.findAll('.colour')).toHaveLength(1)
      await save()
      expect(puts()[0]!.body.colours).toHaveLength(1)
      expect(puts()[0]!.body.stock).toHaveLength(2)
    })

    it('says why a hoodie somebody ordered can\'t be deleted', async () => {
      api[`DELETE /admin/products/${ID}`] = () => json(409, { reason: 'ordered' })
      await open()
      await button('Supprimer ce hoodie').trigger('click')
      await button('Supprimer', question()).trigger('click')
      await flushPromises()
      expect(wrapper.text()).toContain('Ce hoodie a été commandé : tu peux le passer en Brouillon, pas le supprimer.')
      expect(router.currentRoute.value.path).toBe(`/hoodies/${ID}`)
    })

    it('before deleting the hoodie', async () => {
      const removed = vi.fn<() => Response>(() => json(204))
      api[`DELETE /admin/products/${ID}`] = removed
      await open()
      await field('Nom').setValue('Autre nom')
      await button('Supprimer ce hoodie').trigger('click')
      expect(question().text()).toContain('Supprimer Nuit ?')
      expect(question().text()).toContain("Ses photos et son stock seront effacés. C'est définitif.")
      await button('Annuler', question()).trigger('click')
      expect(removed).not.toHaveBeenCalled()
      await button('Supprimer ce hoodie').trigger('click')
      await button('Supprimer', question()).trigger('click')
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/hoodies'))
      expect(removed).toHaveBeenCalledTimes(1)
    })
  })

  describe('photos', () => {
    const file = (name: string, size = 10) => {
      const one = new File(['x'], name, { type: 'image/jpeg' })
      Object.defineProperty(one, 'size', { value: size })
      return one
    }
    const choose = async (colour: string, files: File[]) => {
      const input = blockOf(colour).get<HTMLInputElement>('input[type="file"]')
      Object.defineProperty(input.element, 'files', { value: files, configurable: true })
      await input.trigger('change')
    }
    const shown = (colour: string) => blockOf(colour).findAll('.photo img').map((img) => img.attributes('src'))
    const menuOf = (colour: string, place: number) => blockOf(colour).findAll('.photo')[place - 1]!

    it('asks iPhones for JPEG, and accepts several files', async () => {
      await open()
      const input = blockOf('Noir').get('input[type="file"]')
      expect(input.attributes('accept')).toBe('image/jpeg,image/png,image/webp')
      expect(input.attributes()).toHaveProperty('multiple')
    })

    it('sends the files in the order chosen, and waits for them before saving', async () => {
      await open()
      const pending: ((response: Response) => void)[] = []
      uploads = () => new Promise((resolve) => pending.push(resolve))
      await choose('Blanc', [file('a.jpg'), file('b.jpg')])
      expect(blockOf('Blanc').findAll('.photo--sending')).toHaveLength(2)
      expect(blockOf('Blanc').text()).toContain('Envoi…')
      expect(wrapper.get<HTMLButtonElement>('.save button').element.disabled).toBe(true)
      await vi.waitFor(() => expect(pending).toHaveLength(1))
      pending[0]!(json(201, photo(10)))
      await vi.waitFor(() => expect(pending).toHaveLength(2))
      pending[1]!(json(201, photo(11)))
      await vi.waitFor(() => expect(shown('Blanc')).toEqual(['http://x/s3', 'http://x/s10', 'http://x/s11']))
      await save()
      expect(puts()[0]!.body.colours[1]!.photoIds).toEqual([photo(3).id, photo(10).id, photo(11).id])
    })

    it('lets a stuck photo be cancelled, and goes on with the next one', async () => {
      await open()
      uploads = (one) => (one.name === 'bloquee.jpg' ? new Promise<Response>(() => undefined) : json(201, photo(10)))
      await choose('Noir', [file('bloquee.jpg'), file('a.jpg')])
      await vi.waitFor(() => expect(calls.filter((call) => call.what === 'POST /admin/photos')).toHaveLength(1))
      await blockOf('Noir').get('.photo--sending button').trigger('click')
      await vi.waitFor(() => expect(shown('Noir')).toEqual(['http://x/s1', 'http://x/s2', 'http://x/s10']))
      expect(blockOf('Noir').find('.photo--sending').exists()).toBe(false)
      expect(blockOf('Noir').find('.photos__error').exists()).toBe(false)
      expect(wrapper.get<HTMLButtonElement>('.save button').element.disabled).toBe(false)
    })

    it('gives up a photo that takes more than 3 minutes', async () => {
      await open()
      uploads = () => new Promise<Response>(() => undefined)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      await choose('Noir', [file('lente.jpg')])
      await vi.advanceTimersByTimeAsync(180_000)
      vi.useRealTimers()
      await flushPromises()
      expect(blockOf('Noir').text()).toContain("lente.jpg : L'envoi a échoué. Vérifie ta connexion et réessaie.")
      expect(wrapper.get<HTMLButtonElement>('.save button').element.disabled).toBe(false)
    })

    it('takes files dropped on the colour', async () => {
      await open()
      uploads = () => json(201, photo(10))
      await blockOf('Noir').get('.photos').trigger('drop', { dataTransfer: { files: [file('a.jpg')] } })
      await vi.waitFor(() => expect(shown('Noir')).toHaveLength(3))
    })

    it('explains a refused file and keeps the others', async () => {
      await open()
      uploads = (one) => (one.name === 'b.heic' ? json(415, { reason: 'format' }) : json(201, photo(10)))
      await choose('Noir', [file('b.heic'), file('a.jpg'), file('lourde.jpg', 15 * 1024 * 1024 + 1)])
      await vi.waitFor(() => expect(shown('Noir')).toHaveLength(3))
      expect(blockOf('Noir').text()).toContain("b.heic : Ce format n'est pas accepté. Envoie la photo en JPEG, PNG ou WebP.")
      expect(blockOf('Noir').text()).toContain('lourde.jpg : Cette photo est trop lourde')
      // The one that is too heavy never left the phone
      expect(calls.filter((call) => call.what === 'POST /admin/photos')).toHaveLength(2)
      expect(wrapper.get<HTMLButtonElement>('.save button').element.disabled).toBe(false)
      // Once saved, the refused files are old news
      await save()
      expect(wrapper.text()).toContain('Modifications enregistrées.')
      expect(wrapper.find('.photos__error').exists()).toBe(false)
    })

    it('stops at 8 photos per colour', async () => {
      await open()
      let next = 10
      uploads = () => json(201, photo(next++))
      await choose('Noir', Array.from({ length: 9 }, (_, i) => file(`${i}.jpg`)))
      await vi.waitFor(() => expect(shown('Noir')).toHaveLength(8))
      expect(blockOf('Noir').text()).toContain('8 photos au maximum par couleur.')
      expect(blockOf('Noir').find('input[type="file"]').exists()).toBe(false)
    })

    it('moves and removes photos from their menu, and keeps the focus on them', async () => {
      await open()
      await button('Photo 2 en Noir', menuOf('Noir', 2)).trigger('click')
      expect(menuOf('Noir', 2).findAll('.photo__menu button').map((one) => one.text())).toEqual(['Avancer', 'Mettre en premier', 'Supprimer'])
      await button('Avancer', menuOf('Noir', 2)).trigger('click')
      await flushPromises()
      expect(shown('Noir')).toEqual(['http://x/s2', 'http://x/s1'])
      expect(document.activeElement!.getAttribute('aria-label')).toBe('Photo 1 en Noir')
      expect(wrapper.find('.photo__menu').exists()).toBe(false)

      await button('Photo 1 en Noir', menuOf('Noir', 1)).trigger('click')
      expect(menuOf('Noir', 1).findAll('.photo__menu button').map((one) => one.text())).toEqual(['Reculer', 'Supprimer'])
      // Safari doesn't give the focus to a clicked button, so the menu takes it itself
      expect(document.activeElement!.textContent!.trim()).toBe('Reculer')
      await menuOf('Noir', 1).trigger('keydown', { key: 'Escape' })
      expect(wrapper.find('.photo__menu').exists()).toBe(false)
      expect(document.activeElement!.getAttribute('aria-label')).toBe('Photo 1 en Noir')

      await button('Photo 1 en Noir', menuOf('Noir', 1)).trigger('click')
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await flushPromises()
      expect(wrapper.find('.photo__menu').exists()).toBe(false)

      await button('Photo 1 en Noir', menuOf('Noir', 1)).trigger('click')
      await button('Supprimer', menuOf('Noir', 1)).trigger('click')
      expect(shown('Noir')).toEqual(['http://x/s1'])
    })
  })

  it.each([
    [40, false],
    [-18, true],
  ])('keeps the photo menu on the screen when it would start at %ipx', async (left, turned) => {
    const measure = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left } as DOMRect)
    await open()
    await button('Photo 1 en Noir').trigger('click')
    await flushPromises()
    expect(wrapper.get('.photo__menu').classes('photo__menu--turned')).toBe(turned)
    measure.mockRestore()
  })

  describe('colours', () => {
    const panel = () => wrapper.get<HTMLDialogElement>('dialog.panel')
    const row = (name: string) => panel().findAll('.shade').find((one) => one.text().includes(name))!
    const openPanel = async () => {
      await button('Ajouter une couleur').trigger('click')
      await vi.waitFor(() => expect(panel().findAll('.shade')).toHaveLength(3))
    }

    it('adds a colour from the shared list', async () => {
      await open()
      await openPanel()
      expect(row('Noir').text()).toContain('Déjà sur ce hoodie')
      expect(button('Ajouter', row('Noir'))).toBeUndefined()
      await button('Ajouter', row('Gris')).trigger('click')
      expect(panel().element.open).toBe(false)
      expect(wrapper.findAll('.colour__name').map((name) => name.text())).toEqual(['Noir', 'Blanc', 'Gris'])
      expect(stock('Gris', 'M').element.value).toBe('0')
    })

    it('creates a colour and adds it to the hoodie', async () => {
      const rouge = { id: uuid(4), nameFr: 'Bordeaux', nameEn: 'Burgundy', hex: '#722F37', usedBy: 0 }
      api['POST /admin/colours'] = () => json(201, rouge)
      await open()
      await openPanel()
      await button('Nouvelle couleur', panel()).trigger('click')
      await button('Ajouter la couleur', panel()).trigger('click')
      expect(errorOf(field('Nom en français'))).toBe('Indique un nom.')
      await field('Nom en français').setValue('Bordeaux')
      await field('Nom en anglais').setValue('Burgundy')
      await panel().get('input[type="color"]').setValue('#722f37')
      await button('Ajouter la couleur', panel()).trigger('click')
      await vi.waitFor(() => expect(wrapper.findAll('.colour__name').map((name) => name.text())).toContain('Bordeaux'))
      expect(calls.at(-1)!.body).toEqual({ nameFr: 'Bordeaux', nameEn: 'Burgundy', hex: '#722F37' })
    })

    it('corrects a colour, also on the open hoodie, without counting it as a change', async () => {
      api[`PUT /admin/colours/${noir.id}`] = (body) => json(200, { ...noir, ...(body as object) })
      await open()
      await openPanel()
      await button('Modifier Noir', panel()).trigger('click')
      expect(field('Nom en français').element.value).toBe('Noir')
      await field('Nom en français').setValue('Noir profond')
      await button('Corriger la couleur', panel()).trigger('click')
      await vi.waitFor(() => expect(wrapper.findAll('.colour__name')[0]!.text()).toBe('Noir profond'))
      await button('Fermer', panel()).trigger('click')
      await router.push('/hoodies')
      expect(router.currentRoute.value.path).toBe('/hoodies')
    })

    it('explains a name already taken and a colour that is used', async () => {
      api['POST /admin/colours'] = () => json(409, { reason: 'taken' })
      api[`DELETE /admin/colours/${gris.id}`] = () => json(409, { reason: 'used', usedBy: 2 })
      await open()
      await openPanel()
      await button('Supprimer Gris', panel()).trigger('click')
      await vi.waitFor(() => expect(panel().text()).toContain('Cette couleur est utilisée par 2 hoodies.'))
      expect(button('Supprimer Noir', panel())).toBeUndefined()
      await button('Nouvelle couleur', panel()).trigger('click')
      await field('Nom en français').setValue('Noir')
      await field('Nom en anglais').setValue('Black')
      await button('Ajouter la couleur', panel()).trigger('click')
      const bleu = { id: uuid(5), nameFr: 'Bleu', nameEn: 'Blue', hex: '#1B3F8B', usedBy: 0 }
      api['GET /admin/colours'] = () => json(200, [blanc, bleu, gris, noir])
      await field('Nom en français').setValue('Bleu')
      await button('Ajouter la couleur', panel()).trigger('click')
      await vi.waitFor(() => expect(errorOf(field('Nom en français'))).toBe('Cette couleur est déjà dans la liste.'))
      // A colleague has just added it: it is there when going back to the list
      await flushPromises()
      await button('Annuler', panel()).trigger('click')
      expect(panel().findAll('.shade b').map((name) => name.text())).toEqual(['Blanc', 'Bleu', 'Gris', 'Noir'])
    })

    it('reorders the colours: the first one gives the main photo', async () => {
      await open()
      await button('Monter Blanc').trigger('click')
      expect(wrapper.findAll('.colour__name').map((name) => name.text())).toEqual(['Blanc', 'Noir'])
      expect(blockOf('Blanc').find('.photo__main').exists()).toBe(true)
      expect(wrapper.get('.tv-card img').attributes('src')).toBe('http://x/m3')
      // "Monter" is gone from the first colour: the focus stays on what can still be done
      await flushPromises()
      expect(document.activeElement!.getAttribute('aria-label')).toBe('Descendre Blanc')
    })
  })

  it("shows the shop's card while typing", async () => {
    await open()
    const card = wrapper.get('.tv-card')
    for (const text of ['Nuit', '89,500 TND', 'Ma phrase']) expect(card.text()).toContain(text)
    await field('Nom').setValue('Jour')
    await field('Prix en TND').setValue('120')
    await wrapper.get('[role="switch"]').trigger('click')
    expect(card.text()).toContain('Jour')
    expect(card.text()).toContain('120 TND')
    expect(card.text()).not.toContain('Ma phrase')
  })
})
