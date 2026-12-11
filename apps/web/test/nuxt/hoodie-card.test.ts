import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import HoodieCard from '~/components/HoodieCard.vue'
import { card } from '../fixtures/home'

const mounted: { unmount(): void }[] = []
const mount = async (props: InstanceType<typeof HoodieCard>['$props'], route = '/fr/homme') => {
  const wrapper = await mountSuspended(HoodieCard, { props, route })
  mounted.push(wrapper)
  return wrapper
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

describe('the hoodie card', () => {
  it('opens the hoodie, or the address it is given', async () => {
    expect((await mount({ hoodie: card('Sweat Noir') })).find('a').attributes('href')).toBe('/fr/hoodie/sweat-noir')
    expect((await mount({ hoodie: card('Sweat Noir'), to: '/fr/hoodie/sweat-noir?colour=blanc' })).find('a').attributes('href')).toBe('/fr/hoodie/sweat-noir?colour=blanc')
  })

  it('shows the sizes, a sold-out size crossed out', async () => {
    const wrapper = await mount({
      hoodie: card('Sweat Noir'),
      sizes: [
        { size: 's', inStock: true },
        { size: 'm', inStock: false },
        { size: 'xxl', inStock: true },
      ],
    })
    const sizes = wrapper.find('.card__sizes')
    expect(sizes.text()).toBe('S M XXL')
    expect(sizes.find('s').text()).toBe('M')
    expect(sizes.attributes('aria-label')).toBe('Tailles : S, M épuisé, XXL')
  })

  it('says when every size is sold out', async () => {
    const wrapper = await mount({ hoodie: card('Sweat Noir', { soldOut: true }), sizes: [{ size: 'm', inStock: false }] })
    expect(wrapper.find('.card__sizes').text()).toBe('Épuisé dans toutes les tailles')
    expect(wrapper.find('.card__sold').text()).toBe('Épuisé')
  })

  it('says what is new, unless it is sold out', async () => {
    expect((await mount({ hoodie: card('Sweat Noir'), isNew: true })).find('.card__new').text()).toBe('Nouveau')
    expect((await mount({ hoodie: card('Sweat Noir', { soldOut: true }), isNew: true })).find('.card__new').exists()).toBe(false)
    expect((await mount({ hoodie: card('Sweat Noir') })).find('.card__new').exists()).toBe(false)
    expect((await mount({ hoodie: card('Sweat Noir') })).find('.card__sizes').exists()).toBe(false)
  })

  it('speaks English', async () => {
    const wrapper = await mount({ hoodie: card('Sweat Noir'), isNew: true, sizes: [{ size: 'm', inStock: false }, { size: 'l', inStock: true }] }, '/en/men')
    expect(wrapper.find('.card__new').text()).toBe('New')
    expect(wrapper.find('.card__sizes').attributes('aria-label')).toBe('Sizes: M sold out, L')
    expect(wrapper.find('a').attributes('href')).toBe('/en/hoodie/sweat-noir')
  })
})
