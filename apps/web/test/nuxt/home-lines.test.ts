import { mountSuspended as mount } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import HomeLines from '~/components/home/HomeLines.vue'
import HomeSides from '~/components/home/HomeSides.vue'
import { photo } from '../fixtures/home'

const mounted: { unmount(): void }[] = []
const mountSuspended: typeof mount = async (...args) => {
  const wrapper = await mount(...args)
  mounted.push(wrapper)
  return wrapper
}
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

const line = (text: string, lineSource = '') => ({ slug: text.toLowerCase().replace(/\W+/g, '-'), name: `Sweat ${text}`, line: text, lineSource, photo: photo(text) })

describe('the lines', () => {
  it('passes three lines one by one, with a bar for each', async () => {
    const lines = await mountSuspended(HomeLines, { route: '/fr/', props: { lines: [line('Une', 'La rue'), line('Deux'), line('Trois')] } })
    const section = lines.get('section.lines')
    expect(section.attributes('style')).toContain('--n: 3')
    expect(section.get('h2').text()).toBe('Certains hoodies portent une phrase.')
    const bars = section.findAll('.lines__steps button')
    expect(bars.map((bar) => bar.attributes('aria-label'))).toEqual(['Phrase 1 sur 3', 'Phrase 2 sur 3', 'Phrase 3 sur 3'])
    expect(section.findAll('.lines__line').map((one) => one.text())).toEqual(['Une', 'Deux', 'Trois'])
    expect(section.get('.lines__says li').classes()).toContain('is-on')
    expect(section.text()).toContain('La rue')
    expect(section.findAll('a').find((a) => a.text() === 'Voir ce hoodie')?.attributes('href')).toBe('/fr/hoodie/une')
  })

  it('keeps working when a refresh brings fewer lines', async () => {
    // With reduced motion the bars switch the line in place
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
    const lines = await mountSuspended(HomeLines, { route: '/fr/', props: { lines: [line('Une'), line('Deux'), line('Trois')] } })
    await lines.findAll('.lines__steps button')[2]!.trigger('click')
    expect(lines.get('.lines__says li.is-on').text()).toContain('Trois')
    await lines.setProps({ lines: [line('Seule')] })
    expect(lines.get('.lines__says li.is-on').text()).toContain('Seule')
    expect(lines.findAll('a').find((a) => a.text() === 'Voir ce hoodie')?.attributes('href')).toBe('/fr/hoodie/seule')
    vi.restoreAllMocks()
  })

  it('shows one line without bars, not pinned', async () => {
    const lines = await mountSuspended(HomeLines, { route: '/fr/', props: { lines: [line('Seule')] } })
    expect(lines.find('.lines__steps').exists()).toBe(false)
    expect(lines.get('section.lines').classes()).not.toContain('is-pinned')
  })

  it('writes no empty paragraph without a source', async () => {
    const lines = await mountSuspended(HomeLines, { route: '/fr/', props: { lines: [line('Seule')] } })
    expect(lines.find('.lines__source').exists()).toBe(false)
  })

  it('shows nothing without a line', async () => {
    const lines = await mountSuspended(HomeLines, { route: '/fr/', props: { lines: [] } })
    expect(lines.find('section').exists()).toBe(false)
  })

  it('makes a long line smaller', async () => {
    const lines = await mountSuspended(HomeLines, { route: '/fr/', props: { lines: [line('Courte'), line('x'.repeat(80))] } })
    const [short, long] = lines.findAll('.lines__line')
    expect(short!.attributes('style')).toContain('--fit: 1')
    expect(Number(long!.attributes('style')!.match(/--fit: ([\d.]+)/)![1])).toBeCloseTo(Math.sqrt(30 / 80), 3)
  })
})

describe('Homme / Femme', () => {
  it('links both sides, with their photos', async () => {
    const sides = await mountSuspended(HomeSides, { route: '/fr/', props: { sides: { men: photo('homme'), women: photo('femme') } } })
    const links = sides.findAll('a')
    expect(links.map((a) => a.attributes('href'))).toEqual(['/fr/homme', '/fr/femme'])
    expect(links.map((a) => a.find('img').attributes('src'))).toEqual([photo('homme').urls.large, photo('femme').urls.large])
    expect(links[0]!.text()).toContain('Voir les hoodies homme')
    expect(sides.get('h2').text().replace(/\s+/g, ' ')).toBe('Choisis ton camp')
  })

  it('leaves a side without a hoodie dark, with only its word', async () => {
    const sides = await mountSuspended(HomeSides, { route: '/fr/', props: { sides: { men: photo('homme'), women: null } } })
    const [, women] = sides.findAll('a')
    expect(women!.find('img').exists()).toBe(false)
    expect(women!.text()).toContain('Femme')
  })

  it("uses the brand's photos when there are some", async () => {
    const picture = (src: string) => ({ src, width: 1200, height: 1600, alt: { fr: 'Photo', en: 'Photo' } })
    const sides = await mountSuspended(HomeSides, {
      route: '/fr/',
      props: { sides: { men: photo('homme'), women: null }, media: { men: picture('/home/men.jpg'), women: picture('/home/women.jpg') } },
    })
    expect(sides.findAll('img').map((img) => img.attributes('src'))).toEqual(['/home/men.jpg', '/home/women.jpg'])
  })
})
