import { mountSuspended as mount } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import HomeFilm from '~/components/home/HomeFilm.vue'
import HomeNear from '~/components/home/HomeNear.vue'
import HomeStreet from '~/components/home/HomeStreet.vue'
import type { HomeMedia, Picture } from '~/home/media'

const mounted: { unmount(): void }[] = []
const mountSuspended: typeof mount = async (...args) => {
  const wrapper = await mount(...args)
  mounted.push(wrapper)
  return wrapper
}
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

const picture = (src: string): Picture => ({ src, width: 1000, height: 1250, alt: { fr: `Photo ${src}`, en: `Photo ${src}` } })
const film = (sound = false): NonNullable<HomeMedia['film']> => ({
  wide: { src: '/home/film.mp4', poster: '/home/film.jpg' },
  upright: { src: '/home/film-tall.mp4', poster: '/home/film-tall.jpg' },
  sound,
  subtitle: { fr: 'Une phrase du film', en: 'A line from the film' },
  speaker: { fr: 'Quelqu’un', en: 'Someone' },
})
const near: NonNullable<HomeMedia['near']> = {
  slug: 'sweat-camel',
  photo: picture('/home/near.jpg'),
  hood: { x: 0.47, y: 0.19, zoom: 2 },
  fabric: { x: 0.43, y: 0.54, zoom: 3.3 },
  texts: { hood: { fr: 'Doublée.', en: 'Lined.' }, fabric: { fr: 'Coton épais.', en: 'Heavy cotton.' } },
}

describe('without their media', () => {
  it('shows none of the three', async () => {
    expect((await mountSuspended(HomeFilm, { route: '/fr/', props: { shownName: 'Drop 001' } })).find('section').exists()).toBe(false)
    expect((await mountSuspended(HomeStreet, { route: '/fr/', props: {} })).find('section').exists()).toBe(false)
    expect((await mountSuspended(HomeNear, { route: '/fr/', props: { hoodie: { slug: 'x', name: 'X', priceMillimes: 1000 } } })).find('section').exists()).toBe(false)
  })
})

describe('the film', () => {
  it('has both cuts, starts muted and loads nothing up front', async () => {
    const section = await mountSuspended(HomeFilm, { route: '/fr/', props: { film: film(), shownName: 'Drop 001' } })
    const video = section.get('video')
    expect(video.attributes('data-wide')).toBe('/home/film.mp4')
    expect(video.attributes('data-upright')).toBe('/home/film-tall.mp4')
    expect(video.attributes('poster')).toBe('/home/film.jpg')
    expect(video.attributes('preload')).toBe('none')
    expect(video.attributes('playsinline')).toBeDefined()
    expect((video.element as HTMLVideoElement).muted).toBe(true)
    expect(video.attributes('src')).toBeUndefined()
    expect(section.get('h2').text().replace(/\s+/g, ' ')).toBe('Le film')
    expect(section.text()).toContain('Une phrase du film')
    expect(section.text()).toContain('Quelqu’un')
  })

  it('leads to the shown drop, and only then', async () => {
    const withDrop = await mountSuspended(HomeFilm, { route: '/fr/', props: { film: film(), shownName: 'Drop 001' } })
    expect(withDrop.findAll('a').find((a) => a.text() === 'Voir le drop 001')?.attributes('href')).toBe('/fr/nouveau-drop')
    const without = await mountSuspended(HomeFilm, { route: '/fr/', props: { film: film(), shownName: null } })
    expect(without.findAll('a')).toHaveLength(0)
  })

  it('pauses and plays again, and has a sound button only with sound', async () => {
    const section = await mountSuspended(HomeFilm, { route: '/fr/', props: { film: film(), shownName: null } })
    const pause = section.get('button.film__pause')
    expect(pause.text()).toBe('Pause')
    await pause.trigger('click')
    expect(pause.text()).toBe('Lire le film')
    expect(section.find('button.film__sound').exists()).toBe(false)
    const loud = await mountSuspended(HomeFilm, { route: '/fr/', props: { film: film(true), shownName: null } })
    expect(loud.get('button.film__sound').text()).toBe('Son')
  })
})

describe('Vu dans la rue', () => {
  it('waits for four photos', async () => {
    const three = await mountSuspended(HomeStreet, { route: '/fr/', props: { photos: [1, 2, 3].map((n) => picture(`/home/rue-${n}.jpg`)) } })
    expect(three.find('section').exists()).toBe(false)
  })

  it('shows up to eight photos, none of them a link', async () => {
    const street = await mountSuspended(HomeStreet, { route: '/fr/', props: { photos: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => picture(`/home/rue-${n}.jpg`)) } })
    expect(street.get('h2').text()).toBe('Vu dans la rue')
    expect(street.text()).toContain('Tague-nous, tu finiras peut-être ici.')
    expect(street.findAll('img')).toHaveLength(8)
    expect(street.findAll('a')).toHaveLength(0)
    // The account is a placeholder: plain text until it is known
    expect(street.text()).toContain('@[compte_instagram]')
  })
})

describe('De près', () => {
  it('needs its hoodie on sale', async () => {
    const hidden = await mountSuspended(HomeNear, { route: '/fr/', props: { media: near, hoodie: null } })
    expect(hidden.find('section').exists()).toBe(false)
  })

  it('goes from the whole hoodie to the hood and the fabric', async () => {
    const section = await mountSuspended(HomeNear, { route: '/fr/', props: { media: near, hoodie: { slug: 'sweat-camel', name: 'Sweat Camel', priceMillimes: 89_000 } } })
    expect(section.get('h2').text()).toBe('De près')
    expect(section.text()).toContain('Sweat Camel, 89 TND')
    expect(section.findAll('h3').map((h) => h.text())).toEqual(['La capuche', 'Le tissu'])
    expect(section.text()).toContain('Doublée.')
    expect(section.text()).toContain('Coton épais.')
    expect(section.findAll('a').find((a) => a.text() === 'Voir ce hoodie')?.attributes('href')).toBe('/fr/hoodie/sweat-camel')
    expect(section.get('img').attributes('src')).toBe('/home/near.jpg')
  })
})
