import type { Audience, Size, StoreHoodieColour, StoreHoodieDetail } from '@tunivibe/schemas'

/** The hoodie page's rules (features/hoodie-page.md, "How it works"). */

const hasPieceLeft = (colour: StoreHoodieColour) => colour.sizes.some((entry) => entry.inStock)

/** The colour of the address when the hoodie has it, otherwise the first with a piece left, otherwise the first. */
export function chooseColour(hoodie: StoreHoodieDetail, key: string | undefined): StoreHoodieColour {
  return hoodie.colours.find((colour) => colour.key === key) ?? hoodie.colours.find(hasPieceLeft) ?? hoodie.colours[0]!
}

/** The chosen size stays when the new colour has a piece in it; otherwise no size is chosen. */
export function sizeAfterColour(colour: StoreHoodieColour, size: Size | null): Size | null {
  return size !== null && colour.sizes.some((entry) => entry.size === size && entry.inStock) ? size : null
}

/** The shop's doors a hoodie is behind: a Mixte one under both (D-025). */
export function doorsOf(audience: Audience): ('homme' | 'femme')[] {
  return audience === 'men' ? ['homme'] : audience === 'women' ? ['femme'] : ['homme', 'femme']
}

/** schema.org's `Product`, for search engines: the price in TND and the stock of the colour shown. */
export function hoodieJsonLd(hoodie: StoreHoodieDetail, colour: StoreHoodieColour, url: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: hoodie.name,
    image: colour.photos[0]?.urls.large,
    description: hoodie.summary || undefined,
    brand: { '@type': 'Brand', name: 'TUNIVIBE' },
    offers: {
      '@type': 'Offer',
      price: (hoodie.priceMillimes / 1000).toFixed(3),
      priceCurrency: 'TND',
      availability: hasPieceLeft(colour) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url,
    },
  }
}

/** What "Ajouter au sac" says: sold out in every colour, in this one, or ready. */
export function addLabelKey(hoodie: StoreHoodieDetail, colour: StoreHoodieColour): 'hoodie.add' | 'hoodie.soldOutColour' | 'hoodie.soldOut' {
  if (!hoodie.colours.some(hasPieceLeft)) return 'hoodie.soldOut'
  return hasPieceLeft(colour) ? 'hoodie.add' : 'hoodie.soldOutColour'
}
