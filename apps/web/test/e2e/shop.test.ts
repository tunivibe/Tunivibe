import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import type { StoreNextDrop, StoreShop } from '@tunivibe/schemas'
import { $fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'
import { shopAnswer, shopColour, shopHoodie } from '../fixtures/shop'

// A small API that answers like the real one (features/shop.md, "API"): the store draws the shop from it on the server
const men: StoreShop = shopAnswer([
  shopHoodie('Sweat En M', { colours: [shopColour('noir', { m: true, l: true }, 'sweat-en-m')] }),
  shopHoodie('Sweat Sans M', { colours: [shopColour('noir', { m: false, l: true }, 'sweat-sans-m')] }),
  shopHoodie('Sweat Mixte', { audience: 'unisex', colours: [shopColour('blanc', { m: true }, 'sweat-mixte')] }),
])
const women: StoreShop = shopAnswer([shopHoodie('Sweat Femme', { audience: 'women', price: 95_500 })])
const drop: StoreShop = shopAnswer([shopHoodie('Sweat Du Drop', { dropPosition: 0 })], { drop: { name: 'Drop 001', introFr: 'Le premier drop.', introEn: 'The first drop.' } })
const next: StoreNextDrop = { now: '2026-12-11T12:00:00.000Z', next: null }
const shops: Record<string, StoreShop> = { men, women, drop }

const api = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://api.test')
  const answer = url.pathname === '/api/store/hoodies' ? shops[url.searchParams.get('for') ?? ''] : url.pathname === '/api/store/next-drop' ? next : undefined
  res.writeHead(answer ? 200 : 404, { 'content-type': 'application/json' })
  res.end(JSON.stringify(answer ?? {}))
})
await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve))
process.env.NUXT_PUBLIC_API_BASE = `http://127.0.0.1:${(api.address() as AddressInfo).port}/api`

await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)) })

afterAll(() => {
  api.close()
})

/** The text of a page, without its markup. */
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('the shop, drawn on the server', () => {
  it('draws the filters of its address: only the hoodies with a piece in M', async () => {
    const html = await $fetch<string>('/fr/homme?size=M')
    // The grid as drawn; the page's data carries every hoodie behind the door, for the browser's filters
    const grid = html.slice(html.indexOf('class="shop__grid"'), html.indexOf('</ul>', html.indexOf('class="shop__grid"')))
    expect(grid).toContain('Sweat En M')
    expect(grid).toContain('Sweat Mixte')
    expect(grid).not.toContain('Sweat Sans M')
    expect(text(html)).toContain('2 pièces en taille M')
    expect(html).toContain('<title>Homme · TUNIVIBE</title>')
  })

  it('is a form that works without JavaScript', async () => {
    const html = await $fetch<string>('/fr/homme')
    expect(html).toMatch(/<form[^>]*id="shop-filters"[^>]*method="get"|<form[^>]*method="get"[^>]*id="shop-filters"/)
    expect(html).toMatch(/<input[^>]*name="size"[^>]*value="M"/)
    expect(html).toMatch(/<select[^>]*name="sort"[^>]*form="shop-filters"|<select[^>]*form="shop-filters"[^>]*name="sort"/)
    // Without JavaScript the phone shows the filters and the form's button
    expect(html).toMatch(/<noscript[^>]*><style>\.shop__side\{display:flex!important\}/)
  })

  it('draws the chosen sort as chosen, so the form keeps it', async () => {
    const html = await $fetch<string>('/fr/homme?sort=price-up')
    expect(html).toMatch(/<option[^>]*value="price-up"[^>]*selected/)
    expect(html).not.toMatch(/<option[^>]*value="new"[^>]*selected/)
  })

  it('keeps the view when the language changes', async () => {
    const html = await $fetch<string>('/fr/homme?size=M&sort=price-up')
    expect(html).toMatch(/href="\/en\/men\?size=M&amp;sort=price-up"/)
  })

  it('speaks English', async () => {
    const html = await $fetch<string>('/en/women')
    expect(html).toContain('<title>Women · TUNIVIBE</title>')
    expect(text(html)).toContain('1 piece')
    expect(html).toContain('95.500 TND')
  })

  it('titles Nouveau drop with the drop', async () => {
    const html = await $fetch<string>('/fr/nouveau-drop')
    expect(html).toContain('<title>Drop 001 · TUNIVIBE</title>')
    expect(text(html)).toContain('Le premier drop.')
    expect(html).toContain('Sweat Du Drop')
    expect(html).toMatch(/<meta[^>]*name="description"[^>]*content="Le premier drop\."/)
  })

  it('describes Homme and Femme, and shares the first hoodie', async () => {
    const html = await $fetch<string>('/fr/homme')
    expect(html).toMatch(/<meta[^>]*name="description"[^>]*content="[^"]+"/)
    expect(html).toMatch(/<meta[^>]*property="og:image"[^>]*content="https:\/\/api\.test\/api\/photos\/sweat-en-m-noir-1-1600\.webp"/)
  })
})
