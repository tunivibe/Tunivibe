/**
 * The dashboard's way to call the API (features/team-sign-in.md): it sends the
 * sign-in cookies, and when the 15-minute access token has run out it renews the
 * sign-in once and retries. Tabs take turns to renew, so two tabs waking up at
 * the same time don't trip the API's stolen-token protection.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API answered ${status}`)
  }
}

/** How long a page waits for a save, or for what it saves, before giving up. */
export const SAVE_TIMEOUT_MS = 30_000

/** The reason the API gives with a refusal, if it gives one. */
export const reasonOf = (error: unknown): unknown =>
  error instanceof ApiError && typeof error.body === 'object' && error.body !== null && 'reason' in error.body ? error.body.reason : undefined

/** What a save was refused for because something changed meanwhile (409 with a reason), or null for any other failure. */
export const refusalOf = <T extends { reason: string }>(error: unknown): T | null =>
  error instanceof ApiError && error.status === 409 && reasonOf(error) ? (error.body as T) : null

const apiBase = () => import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api'

/** Calls that must never trigger a renewal: they are the sign-in itself. */
const NO_RENEWAL = ['/auth/sign-in', '/auth/refresh', '/auth/sign-out', '/auth/password']

function send(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${apiBase()}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      accept: 'application/json',
      // For a file, the browser writes the content type itself
      ...(init.body && !(init.body instanceof FormData) ? { 'content-type': 'application/json' } : {}),
      ...init.headers,
    },
  })
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined
  const text = await response.text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/** Inside the turn: maybe another tab has already renewed, so check first. */
async function renewInTurn(): Promise<boolean> {
  if ((await send('/auth/me')).ok) return true
  return (await send('/auth/refresh', { method: 'POST' })).ok
}

let renewing: Promise<boolean> | null = null

/** Renews the sign-in; calls in the same tab share one renewal. */
export function refreshSession(): Promise<boolean> {
  renewing ??= (
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('tv-refresh', renewInTurn)
      : renewInTurn()
  ).finally(() => {
    renewing = null
  })
  return renewing
}

let signedOut: (() => void) | null = null

/** What to do when renewing fails: the sign-in has ended (member removed, password changed elsewhere). */
export function onSignedOut(handler: () => void): void {
  signedOut = handler
}

/**
 * Gives up when the answer takes too long (or when `cancel` says so): on a weak
 * connection, a request can otherwise hang for minutes. The API may still have done it.
 */
export function withTimeout<T>(ms: number, ask: (signal: AbortSignal) => Promise<T>, cancel?: AbortSignal): Promise<T> {
  const controller = new AbortController()
  return new Promise<T>((resolve, reject) => {
    const giveUp = () => {
      controller.abort()
      reject(new TypeError('No answer in time'))
    }
    const timer = setTimeout(giveUp, ms)
    cancel?.addEventListener('abort', giveUp, { once: true })
    ask(controller.signal)
      .then(resolve, reject)
      .finally(() => {
        clearTimeout(timer)
        cancel?.removeEventListener('abort', giveUp)
      })
  })
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let response = await send(path, init)
  if (response.status === 401 && !NO_RENEWAL.some((prefix) => path.startsWith(prefix))) {
    if (await refreshSession()) response = await send(path, init)
    if (response.status === 401) signedOut?.()
  }
  const body = await readBody(response)
  if (!response.ok) throw new ApiError(response.status, body)
  return body as T
}
