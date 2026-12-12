import { describe, expect, it } from 'vitest'
import { chooseColour, doorsOf, hoodieJsonLd, sizeAfterColour } from '~/utils/hoodie'
import { hoodieColour, hoodieDetail } from '../fixtures/hoodie'

describe('the colour the page opens on', () => {
  const hoodie = hoodieDetail({ colours: [hoodieColour('noir', { m: false }), hoodieColour('blanc', { m: true }), hoodieColour('camel', { m: true })] })

  it("is the address's colour when the hoodie has it", () => {
    expect(chooseColour(hoodie, 'camel').key).toBe('camel')
  })

  it('is otherwise the first colour with a piece left', () => {
    expect(chooseColour(hoodie, 'violet').key).toBe('blanc')
    expect(chooseColour(hoodie, undefined).key).toBe('blanc')
  })

  it('is the first colour when every colour is sold out', () => {
    const soldOut = hoodieDetail({ colours: [hoodieColour('noir', { m: false }), hoodieColour('blanc', { m: false })] })
    expect(chooseColour(soldOut, undefined).key).toBe('noir')
  })
})

describe('the size after a change of colour', () => {
  it('is kept when the new colour has a piece in it', () => {
    expect(sizeAfterColour(hoodieColour('blanc', { m: true }), 'm')).toBe('m')
  })

  it('is unchosen otherwise', () => {
    expect(sizeAfterColour(hoodieColour('blanc', { m: false }), 'm')).toBeNull()
    expect(sizeAfterColour(hoodieColour('blanc', { s: true }), 'm')).toBeNull()
    expect(sizeAfterColour(hoodieColour('blanc'), null)).toBeNull()
  })
})

describe('the path at the top', () => {
  it('names the doors the hoodie is behind', () => {
    expect(doorsOf('men')).toEqual(['homme'])
    expect(doorsOf('women')).toEqual(['femme'])
    expect(doorsOf('unisex')).toEqual(['homme', 'femme'])
  })
})

describe("the hoodie's data for search engines", () => {
  it('gives the price in TND and the stock of the colour shown', () => {
    const hoodie = hoodieDetail()
    const data = hoodieJsonLd(hoodie, hoodie.colours[0]!, 'https://tuni-vibe.com/fr/hoodie/sweat-noir')
    expect(data).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Sweat Noir',
      description: 'Un hoodie en coton épais.',
      image: 'https://api.test/api/photos/noir-1-1600.webp',
      brand: { '@type': 'Brand', name: 'TUNIVIBE' },
      offers: { '@type': 'Offer', price: '89.500', priceCurrency: 'TND', availability: 'https://schema.org/InStock', url: 'https://tuni-vibe.com/fr/hoodie/sweat-noir' },
    })
    const soldOut = hoodieColour('blanc', { m: false })
    expect((hoodieJsonLd(hoodie, soldOut, 'x').offers as { availability: string }).availability).toBe('https://schema.org/OutOfStock')
  })
})
