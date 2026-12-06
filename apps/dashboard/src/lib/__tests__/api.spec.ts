import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiFetch, ApiError } from '../api'

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** A fake API: answers by path, and counts the calls. */
function fakeApi(answers: Record<string, () => Response>) {
  const calls: string[] = []
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => {
    const path = new URL(url).pathname.replace(/^\/api/, '')
    calls.push(path)
    return (answers[path] ?? (() => json(404)))()
  })
  vi.stubGlobal('fetch', fetch)
  return { fetch, calls }
}

describe('apiFetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends the cookies and reads JSON', async () => {
    const { fetch } = fakeApi({ '/admin/ping': () => json(200, { ok: true }) })
    expect(await apiFetch('/admin/ping')).toEqual({ ok: true })
    expect(fetch.mock.calls[0]![1]).toMatchObject({ credentials: 'include' })
  })

  it('renews the sign-in once on a 401, then retries', async () => {
    let pings = 0
    const { calls } = fakeApi({
      '/admin/ping': () => (++pings === 1 ? json(401) : json(200, { ok: true })),
      '/auth/me': () => json(401),
      '/auth/refresh': () => json(204),
    })
    expect(await apiFetch('/admin/ping')).toEqual({ ok: true })
    expect(calls.filter((path) => path === '/auth/refresh')).toHaveLength(1)
  })

  it('gives up after a second 401', async () => {
    fakeApi({ '/admin/ping': () => json(401), '/auth/me': () => json(401), '/auth/refresh': () => json(401) })
    await expect(apiFetch('/admin/ping')).rejects.toMatchObject({ status: 401 })
  })

  it('renews only once when two requests hit a 401 at the same time', async () => {
    let refreshed = false
    const { calls } = fakeApi({
      '/admin/ping': () => (refreshed ? json(200, { ok: true }) : json(401)),
      '/auth/me': () => json(401),
      '/auth/refresh': () => {
        refreshed = true
        return json(204)
      },
    })
    await Promise.all([apiFetch('/admin/ping'), apiFetch('/admin/ping')])
    expect(calls.filter((path) => path === '/auth/refresh')).toHaveLength(1)
  })

  it('lets the browser describe a file being sent', async () => {
    const { fetch } = fakeApi({ '/admin/photos': () => json(201, {}) })
    await apiFetch('/admin/photos', { method: 'POST', body: new FormData() })
    await apiFetch('/admin/photos', { method: 'POST', body: '{}' })
    const types = fetch.mock.calls.map(([, init]) => new Headers(init!.headers).get('content-type'))
    expect(types).toEqual([null, 'application/json'])
  })

  it('never tries to renew while signing in', async () => {
    const { calls } = fakeApi({ '/auth/sign-in': () => json(401, { message: 'Invalid e-mail or password' }) })
    const error = await apiFetch('/auth/sign-in', { method: 'POST', body: '{}' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(calls).toEqual(['/auth/sign-in'])
  })
})
