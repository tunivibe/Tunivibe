/**
 * Reads the store's public API routes (features/home.md), at `NUXT_PUBLIC_API_BASE`. A slow API
 * must never hold a page: after 2.5 seconds the page is drawn without what it would have said.
 */
export function useStoreApi() {
  const base = useRuntimeConfig().public.apiBase as string
  return {
    get: <T>(path: string, query?: Record<string, string>) => $fetch<T>(path, { baseURL: base, query, timeout: 2500, retry: 0 }),
    /**
     * The bag's routes (features/bag.md): any method, a body, and its secret in a header. Asked by the
     * browser only, and given 10 seconds: on a slow phone the shop may keep a piece the store gave up on.
     */
    send: <T>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, headers?: Record<string, string>) =>
      $fetch<T>(path, { baseURL: base, method, body: body as Record<string, unknown> | undefined, headers, timeout: 10_000, retry: 0 }),
  }
}
