import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'

let server: Server | undefined
afterEach(() => {
  server?.closeAllConnections()
  server?.close()
})

describe("the store's API", () => {
  it('gives up on an API that never answers, so the page is drawn without it', async () => {
    server = createServer(() => {}) // accepts, never answers
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
    useRuntimeConfig().public.apiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
    const started = Date.now()
    await expect(useStoreApi().get('/store/next-drop')).rejects.toBeTruthy()
    expect(Date.now() - started).toBeLessThan(4000)
  }, 10_000)

  it('waits longer for a change to the bag: a slow phone must not be told nothing happened when it did', async () => {
    server = createServer((_req, res) => {
      setTimeout(() => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end('{"ok":true}')
      }, 3000)
    })
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
    useRuntimeConfig().public.apiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
    await expect(useStoreApi().send('POST', '/store/bag/lines', {}, { 'X-Bag': 'A'.repeat(43) })).resolves.toEqual({ ok: true })
  }, 10_000)
})
