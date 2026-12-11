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
})
