import { mockNuxtImport, mountSuspended as mount } from '@nuxt/test-utils/runtime'
import type { StoreNextDrop } from '@tunivibe/schemas'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DefaultLayout from '~/layouts/default.vue'
import SiteHeader from '~/components/SiteHeader.vue'

const api = vi.hoisted(() => ({ answers: new Map<string, unknown>() }))

mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string) => {
    const answer = api.answers.get(path)
    if (answer instanceof Error || answer === undefined) throw answer ?? new Error(`no answer for ${path}`)
    return structuredClone(answer)
  },
}))

/** Every mounted page is unmounted after its test, so the next one asks the API again. */
const mounted: { unmount(): void }[] = []
const mountSuspended: typeof mount = async (...args) => {
  const wrapper = await mount(...args)
  mounted.push(wrapper)
  return wrapper
}

const NOW = Date.parse('2026-12-09T12:48:04Z')
const announced: StoreNextDrop = {
  now: new Date(NOW).toISOString(),
  next: { name: 'Drop 002', introFr: '', introEn: '', releaseAt: '2026-12-18T17:00:00.000Z' },
}

beforeEach(() => {
  api.answers.clear()
  clearNuxtData('next-drop')
  for (const key of ['drop-zero', 'shown-drop', 'server-clock', 'rendered-at', 'header-away']) clearNuxtState(key)
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.useRealTimers()
  window.scrollTo(0, 0)
})

describe('the band', () => {
  it('announces the next drop above the header', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    api.answers.set('/store/next-drop', announced)
    const layout = await mountSuspended(DefaultLayout, { route: '/fr/' })
    const band = layout.get('[role="region"][aria-label="Prochain drop"]')
    expect(band.text()).toContain('Drop 002')
    expect(band.text()).toContain('Vendredi 18 décembre à 18:00')
    expect(band.text()).toContain('Ven. 18 déc. à 18:00')
    expect(band.text()).toContain('9 j 04 h 11 min 56 s')
    // The numbers apart from their units, so a phone can show the numbers larger
    expect(band.findAll('.drop-band__value').map((one) => one.text())).toEqual(['9', '04', '11', '56'])
    expect(band.findAll('.drop-band__unit').map((one) => one.text())).toEqual(['j', 'h', 'min', 's'])
    expect(band.attributes('aria-live')).toBeUndefined()
    expect(layout.html().indexOf('Prochain drop')).toBeLessThan(layout.html().indexOf('site-header'))
  })

  it('speaks English on the English pages', async () => {
    api.answers.set('/store/next-drop', announced)
    const layout = await mountSuspended(DefaultLayout, { route: '/en/' })
    const band = layout.get('[role="region"][aria-label="Next drop"]')
    expect(band.text()).toContain('Friday 18 December at 18:00')
  })

  it('says the drop is out at zero', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-18T16:59:58Z'), toFake: ['Date', 'setInterval', 'clearInterval'] })
    api.answers.set('/store/next-drop', { ...announced, now: '2026-12-18T16:59:58.000Z' })
    const layout = await mountSuspended(DefaultLayout, { route: '/fr/' })
    expect(layout.text()).not.toContain('est sorti')
    await vi.advanceTimersByTimeAsync(3000)
    const band = layout.get('[role="region"][aria-label="Prochain drop"]')
    expect(band.text()).toContain('Drop 002 est sorti.')
    expect(band.get('a').text()).toBe('Voir le drop')
    expect(band.get('a').attributes('href')).toMatch(/^\/fr\/?#drop$/)
    expect(useState('drop-zero').value).toBe(true)
  })

  it('shows the next drop in the footer instead of the about line', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    api.answers.set('/store/next-drop', announced)
    const layout = await mountSuspended(DefaultLayout, { route: '/fr/notre-histoire' })
    const footer = layout.get('footer')
    expect(footer.text()).toContain('Drop 002')
    expect(footer.text()).toContain('Vendredi 18 décembre à 18:00')
    expect(footer.text()).not.toContain('[Phrase sur TUNIVIBE]')
    // Away from the home page the shown drop isn't known: no button
    expect(footer.text()).not.toContain('Voir le drop')
  })

  it('offers the shown drop from the footer when the page knows it', async () => {
    api.answers.set('/store/next-drop', announced)
    useState('shown-drop').value = 'Drop 001'
    const layout = await mountSuspended(DefaultLayout, { route: '/fr/' })
    const button = layout.get('footer').findAll('a').find((a) => a.text() === 'Voir le drop 001')
    expect(button?.attributes('href')).toBe('/fr/nouveau-drop')
  })

  it('renders every page without the band when the API is down', async () => {
    api.answers.set('/store/next-drop', new Error('down'))
    const layout = await mountSuspended(DefaultLayout, { route: '/fr/' })
    expect(layout.find('[role="region"][aria-label="Prochain drop"]').exists()).toBe(false)
    expect(layout.get('footer').text()).toContain('[Phrase sur TUNIVIBE]')
  })

  it('shows no band when nothing is announced', async () => {
    api.answers.set('/store/next-drop', { now: announced.now, next: null })
    const layout = await mountSuspended(DefaultLayout, { route: '/fr/' })
    expect(layout.find('[role="region"][aria-label="Prochain drop"]').exists()).toBe(false)
  })
})

describe('the header', () => {
  const scroll = async (y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
    window.dispatchEvent(new Event('scroll'))
    await flushPromises()
  }

  it('steps away on the way down, and comes back on the way up', async () => {
    const header = await mountSuspended(SiteHeader, { route: '/fr/notre-histoire', attachTo: document.body })
    await scroll(0)
    await scroll(400)
    expect(header.get('header').classes()).toContain('is-away')
    await scroll(380)
    expect(header.get('header').classes()).not.toContain('is-away')
  })

  it('opens the phone menu below the header, wherever the band put it', async () => {
    const header = await mountSuspended(SiteHeader, { route: '/fr/', attachTo: document.body })
    const element = header.get('header').element
    element.getBoundingClientRect = () => ({ top: 58, bottom: 119, left: 0, right: 375, width: 375, height: 61, x: 0, y: 58, toJSON: () => ({}) })
    await header.get('button[aria-controls="phone-menu"]').trigger('click')
    expect((header.get('#phone-menu').element as HTMLElement).style.top).toBe('119px')
  })

  it('opens the phone menu where the header ends once it is back, even while it slides in', async () => {
    const header = await mountSuspended(SiteHeader, { route: '/fr/', attachTo: document.body })
    const element = header.get('header').element as HTMLElement
    element.style.transform = 'translateY(-30px)' // still sliding back from above
    element.getBoundingClientRect = () => ({ top: 28, bottom: 89, left: 0, right: 375, width: 375, height: 61, x: 0, y: 28, toJSON: () => ({}) })
    await header.get('button[aria-controls="phone-menu"]').trigger('click')
    expect((header.get('#phone-menu').element as HTMLElement).style.top).toBe('119px')
  })

  it('stays while the phone menu is open', async () => {
    const header = await mountSuspended(SiteHeader, { route: '/fr/', attachTo: document.body })
    await scroll(0)
    await header.get('button[aria-controls="phone-menu"]').trigger('click')
    await scroll(500)
    expect(header.get('header').classes()).not.toContain('is-away')
  })
})
