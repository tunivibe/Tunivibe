import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import type { StoreNextDrop } from '@tunivibe/schemas'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'

// A small API that notes every request it gets, and announces a drop: the checkout never shows the band
const asked: string[] = []
const next: StoreNextDrop = {
  now: '2026-12-13T12:00:00.000Z',
  next: { name: 'Drop 002', introFr: 'Bientôt.', introEn: 'Soon.', releaseAt: '2026-12-20T17:00:00.000Z' },
}
const api = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://api.test').pathname
  asked.push(path)
  const body = path === '/api/store/next-drop' ? next : undefined
  res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body ?? { message: 'Not Found', statusCode: 404 }))
})
await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve))
process.env.NUXT_PUBLIC_API_BASE = `http://127.0.0.1:${(api.address() as AddressInfo).port}/api`

await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)) })

afterAll(() => {
  api.close()
})

describe('the checkout, drawn on the server', () => {
  it('answers its page in its frame, without the band, and leaves the bag and the order to the browser', async () => {
    asked.length = 0
    const res = await fetch('/fr/commande')
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('<title>Commande · TUNIVIBE</title>')
    expect(html).toContain('Retour au sac')
    expect(html).not.toContain('Drop 002')
    // The band is there on the store's other pages
    expect(await (await fetch('/fr/sac')).text()).toContain('Drop 002')
    expect(asked.filter((path) => /\/store\/(bag|delivery|orders)/.test(path))).toEqual([])
  })

  it('speaks English at its own address', async () => {
    const html = await (await fetch('/en/checkout')).text()
    expect(html).toContain('<title>Checkout · TUNIVIBE</title>')
    expect(html).toContain('Back to the bag')
  })

  it('answers the order received page', async () => {
    const res = await fetch('/fr/commande/merci?commande=TV-1001')
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('<title>Commande reçue · TUNIVIBE</title>')
  })
})
