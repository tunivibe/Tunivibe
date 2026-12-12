import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import type { StoreNextDrop } from '@tunivibe/schemas'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'
import { hoodieDetail, hoodiePage } from '../fixtures/hoodie'
import { shopHoodie } from '../fixtures/shop'

// A small API that answers like the real one (features/hoodie-page.md, "API")
const answer = hoodiePage(hoodieDetail(), [shopHoodie('Sweat Voisin')])
const next: StoreNextDrop = { now: '2026-12-12T12:00:00.000Z', next: null }
const api = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://api.test').pathname
  const body = path === '/api/store/hoodies/sweat-noir' ? answer : path === '/api/store/next-drop' ? next : undefined
  res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body ?? { message: 'Not Found', statusCode: 404 }))
})
await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve))
process.env.NUXT_PUBLIC_API_BASE = `http://127.0.0.1:${(api.address() as AddressInfo).port}/api`

await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)) })

afterAll(() => {
  api.close()
})

describe('the hoodie page, drawn on the server', () => {
  it('draws the colour of its address, photos and sizes included', async () => {
    const html = await $fetch<string>('/fr/hoodie/sweat-noir?colour=blanc')
    const gallery = html.slice(html.indexOf('class="hoodie-gallery"'), html.indexOf('class="hoodie__details"'))
    expect(gallery).toContain('blanc-1-960.webp')
    expect(gallery).not.toContain('noir-1-960.webp')
    expect(html).toMatch(/<button[^>]*value="blanc"[^>]*aria-pressed="true"|<button[^>]*aria-pressed="true"[^>]*value="blanc"/)
  })

  it('describes the hoodie for sharing and for search engines', async () => {
    const html = await $fetch<string>('/fr/hoodie/sweat-noir?colour=blanc')
    expect(html).toContain('<title>Sweat Noir · TUNIVIBE</title>')
    expect(html).toMatch(/<meta[^>]*name="description"[^>]*content="Un hoodie en coton épais\."/)
    expect(html).toMatch(/<meta[^>]*property="og:image"[^>]*content="https:\/\/api\.test\/api\/photos\/blanc-1-1600\.webp"/)
    expect(html).toMatch(/<script[^>]*type="application\/ld\+json"[^>]*>[^<]*"priceCurrency":"TND"/)
    expect(html).toMatch(/<link[^>]*rel="canonical"[^>]*href="[^"]*\/fr\/hoodie\/sweat-noir"/)
  })

  it("gives search engines the store's own address, never the server's", async () => {
    // The store is served here on another address than its own (NUXT_PUBLIC_I18N_BASE_URL, as behind the live site's proxy)
    const html = await $fetch<string>('/fr/hoodie/sweat-noir')
    const data = JSON.parse(html.match(/<script[^>]*type="application\/ld\+json"[^>]*>([^<]*)<\/script>/)![1]!) as { offers: { url: string } }
    expect(data.offers.url).toBe('http://localhost:3000/fr/hoodie/sweat-noir')
  })

  it('keeps the colour when the language changes', async () => {
    const html = await $fetch<string>('/fr/hoodie/sweat-noir?colour=blanc')
    expect(html).toMatch(/href="\/en\/hoodie\/sweat-noir\?colour=blanc"/)
  })

  it('answers 404 for a hoodie that is not on sale, and shows none', async () => {
    const res = await fetch('/fr/hoodie/sweat-secret')
    expect(res.status).toBe(404)
    const html = await res.text()
    expect(html).toContain("Ce hoodie n&#39;est pas en vente.")
    expect(html).not.toContain('Sweat Noir')
  })
})
