import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import PhoneMenu from '~/components/PhoneMenu.vue'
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
