import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it } from 'vitest'
import PhoneMenu from '~/components/PhoneMenu.vue'
import DefaultLayout from '~/layouts/default.vue'
import SiteFooter from '~/components/SiteFooter.vue'
import SiteHeader from '~/components/SiteHeader.vue'

describe('the store header', () => {
  it('shows the menu links in French', async () => {
    const header = await mountSuspended(SiteHeader, { route: '/fr/' })
    const links = header.findAll('nav[aria-label="Menu principal"] a')
    expect(links.map((a) => a.text())).toEqual(['Nouveau drop', 'Homme', 'Femme', 'Notre histoire'])
    expect(links.map((a) => a.attributes('href'))).toEqual([
      '/fr/nouveau-drop',
      '/fr/homme',
      '/fr/femme',
      '/fr/notre-histoire',
    ])
  })

  it('switches to the same page in English, with its English address', async () => {
    const header = await mountSuspended(SiteHeader, { route: '/fr/notre-histoire' })
    expect(header.get('a[hreflang="en"]').attributes('href')).toBe('/en/our-story')
    expect(header.get('a[hreflang="fr"]').attributes('aria-current')).toBe('true')
  })

  it('shows the bag but no search or account yet', async () => {
    const header = await mountSuspended(SiteHeader, { route: '/fr/' })
    expect(header.get('a[aria-label="Sac"]').attributes('href')).toBe('/fr/sac')
    expect(header.find('[aria-label="Rechercher"]').exists()).toBe(false)
    expect(header.find('[aria-label="Mon compte"]').exists()).toBe(false)
  })
})

describe('the phone menu', () => {
  it('opens and closes from the keyboard', async () => {
    const menu = await mountSuspended(PhoneMenu, { route: '/fr/', attachTo: document.body })
    const button = menu.get('button[aria-controls="phone-menu"]')
    expect(button.attributes('aria-expanded')).toBe('false')
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
    await menu.get('#phone-menu').trigger('keydown', { key: 'Escape' })
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button.element)
    menu.unmount()
  })
})

describe('the phone menu, from its button', () => {
  it('closes with Escape while the focus is still on the menu button', async () => {
    const menu = await mountSuspended(PhoneMenu, { route: '/fr/', attachTo: document.body })
    const button = menu.get('button[aria-controls="phone-menu"]')
    await button.trigger('click')
    await button.trigger('keydown', { key: 'Escape' })
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button.element)
    menu.unmount()
  })
})

describe('the phone menu, while open', () => {
  it('closes when choosing the page you are already on', async () => {
    const menu = await mountSuspended(PhoneMenu, { route: '/fr/notre-histoire', attachTo: document.body })
    const button = menu.get('button[aria-controls="phone-menu"]')
    await button.trigger('click')
    const current = menu.findAll('#phone-menu a').find((a) => a.text() === 'Notre histoire')!
    await current.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('false')
    menu.unmount()
  })

  it('closes with Escape wherever the focus is', async () => {
    const menu = await mountSuspended(PhoneMenu, { route: '/fr/', attachTo: document.body })
    const button = menu.get('button[aria-controls="phone-menu"]')
    await button.trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await menu.vm.$nextTick()
    expect(button.attributes('aria-expanded')).toBe('false')
    menu.unmount()
  })

  it('keeps the keyboard out of the page behind it', async () => {
    const layout = await mountSuspended(DefaultLayout, { route: '/fr/', attachTo: document.body })
    await layout.get('button[aria-controls="phone-menu"]').trigger('click')
    expect(layout.get('main').attributes('inert')).toBeDefined()
    expect(layout.get('footer').attributes('inert')).toBeDefined()
    await layout.get('button[aria-controls="phone-menu"]').trigger('click')
    expect(layout.get('main').attributes('inert')).toBeUndefined()
    layout.unmount()
  })
})

describe('the phone menu, its languages and the page behind', () => {
  it('switches language to the same page', async () => {
    const menu = await mountSuspended(PhoneMenu, { route: '/fr/notre-histoire' })
    const english = menu.get('#phone-menu a[hreflang="en"]')
    expect(english.text()).toBe('English')
    expect(english.attributes('href')).toBe('/en/our-story')
    expect(menu.get('#phone-menu a[hreflang="fr"]').attributes('aria-current')).toBe('true')
  })

  it('stops the page behind from scrolling while open', async () => {
    const menu = await mountSuspended(PhoneMenu, { route: '/fr/', attachTo: document.body })
    const button = menu.get('button[aria-controls="phone-menu"]')
    await button.trigger('click')
    expect(document.documentElement.style.overflow).toBe('hidden')
    await button.trigger('click')
    expect(document.documentElement.style.overflow).toBe('')
    menu.unmount()
  })

  it.each([
    ['the page you are already on', 'Notre histoire'],
    ['another page', 'Homme'],
  ])('moves the focus to the page content after choosing %s', async (_, label) => {
    const layout = await mountSuspended(DefaultLayout, {
      route: '/fr/notre-histoire',
      attachTo: document.body,
      slots: { default: () => h('h1', 'Titre') },
    })
    await layout.get('button[aria-controls="phone-menu"]').trigger('click')
    await layout.findAll('#phone-menu a').find((a) => a.text() === label)!.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(layout.get('main').element)
    layout.unmount()
  })
})

describe('the store footer', () => {
  it('lists the help and legal links', async () => {
    const footer = await mountSuspended(SiteFooter, { route: '/fr/' })
    for (const href of [
      '/fr/aide/livraison',
      '/fr/aide/retours',
      '/fr/aide/guide-des-tailles',
      '/fr/conditions-de-vente',
      '/fr/confidentialite',
    ]) {
      expect(footer.find(`a[href="${href}"]`).exists()).toBe(true)
    }
    expect(footer.text()).toContain('© [ANNÉE] TUNIVIBE')
  })
})
