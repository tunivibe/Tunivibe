import type { StoreHoodiePage } from '@tunivibe/schemas'

/** What the route answered: the hoodie, or that it isn't on sale. */
type HoodieAnswer = { page: StoreHoodiePage } | { missing: true }

/**
 * A hoodie on sale, from `/api/store/hoodies/:slug` (features/hoodie-page.md). Awaited, so the
 * page is drawn with its answer. A 404 or 400 means "not on sale"; a network error or the
 * 2.5-second limit means the shop isn't answering, and keeps what the page already shows.
 */
export async function useHoodie(slug: string) {
  const api = useStoreApi()
  const key = `hoodie-${slug}`
  const shown = useNuxtData<HoodieAnswer | null>(key)
  const { data, status, refresh } = await useAsyncData<HoodieAnswer | null>(
    key,
    async () => {
      try {
        return { page: await api.get<StoreHoodiePage>(`/store/hoodies/${encodeURIComponent(slug)}`) }
      } catch (error) {
        const code = (error as { statusCode?: number }).statusCode
        if (code === 404 || code === 400) return { missing: true }
        return shown.data.value ?? null
      }
    },
    { default: () => null },
  )
  return {
    page: computed(() => (data.value && 'page' in data.value ? data.value.page : null)),
    state: computed<'shown' | 'notFound' | 'down'>(() => (data.value === null ? 'down' : 'missing' in data.value ? 'notFound' : 'shown')),
    pending: computed(() => status.value === 'pending'),
    refresh: async () => {
      await refresh()
    },
  }
}
