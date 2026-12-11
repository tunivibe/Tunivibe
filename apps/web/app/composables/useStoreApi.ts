/** Reads the store's public API routes (features/home.md), at `NUXT_PUBLIC_API_BASE`. */
export function useStoreApi() {
  const base = useRuntimeConfig().public.apiBase as string
  return {
    get: <T>(path: string, query?: Record<string, string>) => $fetch<T>(path, { baseURL: base, query }),
  }
}
