import type { StoreHome } from '@tunivibe/schemas'
import { homeMedia } from '~/home/media'

/** What the home page shows, from `/api/store/home`. Without an answer, the page shows what doesn't need it. */
export function useHome() {
  const api = useStoreApi()
  const { data, refresh } = useAsyncData<StoreHome | null>(
    'home',
    async () => {
      try {
        return await api.get<StoreHome>('/store/home', homeMedia.near ? { near: homeMedia.near.slug } : undefined)
      } catch {
        return null
      }
    },
    { default: () => null },
  )
  return {
    home: data,
    refresh: async () => {
      await refresh()
    },
  }
}

/** A hoodie's page: `/fr/hoodie/<slug>` (features/home.md, "Addresses"). */
export function useHoodiePath() {
  const localePath = useLocalePath()
  return (slug: string) => localePath({ name: 'hoodie-slug', params: { slug } })
}
