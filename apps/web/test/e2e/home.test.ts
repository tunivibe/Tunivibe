import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import type { StoreNextDrop } from '@tunivibe/schemas'
import { $fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'
import { homeWithDrop } from '../fixtures/home'

// A small API that answers like the real one (features/home.md, "API"): the store renders from it on the server
const next: StoreNextDrop = { now: '2026-12-09T12:48:04.000Z', next: { name: 'Drop 002', introFr: '', introEn: '', releaseAt: '2026-12-18T17:00:00.000Z' } }
const answers: Record<string, unknown> = { '/api/store/home': { ...homeWithDrop(), next: next.next }, '/api/store/next-drop': next }
const api = createServer((req, res) => {
  const answer = answers[(req.url ?? '').split('?')[0]!]
  res.writeHead(answer ? 200 : 404, { 'content-type': 'application/json' })
  res.end(JSON.stringify(answer ?? {}))
})
await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve))
process.env.NUXT_PUBLIC_API_BASE = `http://127.0.0.1:${(api.address() as AddressInfo).port}/api`

await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)) })

afterAll(() => {
  api.close()
})

describe('the home page, rendered on the server', () => {
  it('shows the drop, its cards and the band in French', async () => {
    const html = await $fetch<string>('/fr/')
    expect(html).toContain('Drop 001')
    expect(html.match(/href="\/fr\/hoodie\/[^"]+"/g)?.length).toBeGreaterThanOrEqual(4)
    expect(html).toContain('Vendredi 18 décembre à 18:00')
    expect(html).toContain('Voir le drop 001')
    expect(html).toMatch(/<meta[^>]*property="og:image"[^>]*content="https:\/\/api\.test\/api\/photos\/Sweat Camel-1-1600\.webp"/)
    expect(html).toContain('<title>TUNIVIBE · Le streetwear de Tunisie</title>')
  })

  it('holds every section in the HTML, before any script runs', async () => {
    // The text of the page, without its markup: the sentence's words are each in their own tag
    const html = (await $fetch<string>('/fr/')).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
    for (const text of ['Le streetwear de Tunisie.', 'Streetwear tunisien, avec ou sans mots.', 'Ma phrase à moi', 'Choisis ton camp', 'Paiement à la livraison', 'Lire notre histoire']) {
      expect(html).toContain(text)
    }
  })

  it('speaks English at /en/', async () => {
    const html = await $fetch<string>('/en/')
    expect(html).toContain('Friday 18 December at 18:00')
    expect(html).toContain('See drop 001')
    expect(html).toContain('The first drop.')
    expect(html).toContain('89.500 TND')
  })

  it('shows nothing the API did not send', async () => {
    expect(await $fetch<string>('/fr/')).not.toContain('Sweat Secret')
  })
})
