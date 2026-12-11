/**
 * Reads the store's public API routes (features/home.md), at `NUXT_PUBLIC_API_BASE`. A slow API
 * must never hold a page: after 2.5 seconds the page is drawn without what it would have said.
 */
export function useStoreApi() {
  const base = useRuntimeConfig().public.apiBase as string
  return {
    get: <T>(path: string, query?: Record<string, string>) => $fetch<T>(path, { baseURL: base, query, timeout: 2500, retry: 0 }),
  }
}
