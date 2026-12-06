import { afterEach, describe, expect, it, vi } from 'vitest'
import { signedOutPinia } from '@/test-utils/session'
import { useSessionStore } from '../session'

const json = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status })

describe('session store', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the signed-in member once', async () => {
    signedOutPinia()
    const fetch = vi.fn<() => Promise<Response>>(async () => json(200, { id: 'm1', name: 'Sadek', email: 'sadek@example.tn' }))
    vi.stubGlobal('fetch', fetch)
    const session = useSessionStore()
    await session.load()
    await session.load()
    expect(session.member?.name).toBe('Sadek')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('knows nobody is signed in when the API says so', async () => {
    signedOutPinia()
    vi.stubGlobal('fetch', vi.fn<() => Promise<Response>>(async () => json(401)))
    const session = useSessionStore()
    await session.load()
    expect(session.member).toBeNull()
  })

  it('forgets the member when signing out', async () => {
    signedOutPinia()
    vi.stubGlobal('fetch', vi.fn<() => Promise<Response>>(async () => json(204)))
    const session = useSessionStore()
    session.$patch({ member: { id: 'm1', name: 'Sadek', email: 'sadek@example.tn' } })
    await session.signOut()
    expect(session.member).toBeNull()
  })
})
