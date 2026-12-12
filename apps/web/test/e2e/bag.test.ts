import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import type { StoreNextDrop } from '@tunivibe/schemas'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it } from 'vitest'

// A small API that notes every request it gets: the bag is only ever read by the browser (features/bag.md)
const asked: string[] = []
const next: StoreNextDrop = { now: '2026-12-12T12:00:00.000Z', next: null }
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

describe('the bag, drawn on the server', () => {
  it('answers its page with the title, and leaves the bag to the browser', async () => {
    asked.length = 0
    const res = await fetch('/fr/sac')
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('<title>Ton sac · TUNIVIBE</title>')
    expect(html).toMatch(/<h1[^>]*>Ton sac<\/h1>/)
    expect(asked.filter((path) => path.startsWith('/api/store/bag'))).toEqual([])
  })

  it("links the header's bag to its page, for a browser without JavaScript", async () => {
    const html = await (await fetch('/fr/sac')).text()
    expect(html).toMatch(/<a[^>]*href="\/fr\/sac"[^>]*class="[^"]*site-header__bag|<a[^>]*class="[^"]*site-header__bag[^"]*"[^>]*href="\/fr\/sac"/)
    const english = await (await fetch('/en/bag')).text()
    expect(english).toContain('<title>Your bag · TUNIVIBE</title>')
  })
})
