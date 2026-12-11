import type { StoreHome } from '@tunivibe/schemas'
import { homeMedia } from '~/home/media'

/** What the home page shows, from `/api/store/home`. Without an answer, the page shows what doesn't need it. */
export function useHome() {
  const api = useStoreApi()
  // A failed request keeps what the page already shows: at the release, a phone that just woke may still be reconnecting
  let lastGood: StoreHome | null = null
  const { data, refresh } = useAsyncData<StoreHome | null>(
    'home',
    async () => {
      try {
        lastGood = await api.get<StoreHome>('/store/home', homeMedia.near ? { near: homeMedia.near.slug } : undefined)
      } catch {
        // Nothing new: the page stays as it is
      }
      return lastGood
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

/** A hoodie's page: `/fr/hoodie/<slug>` (features/home.md, "Addresses"), in a colour when the shop chose one. */
export function useHoodiePath() {
  const localePath = useLocalePath()
  return (slug: string, colour?: string) => localePath({ name: 'hoodie-slug', params: { slug }, query: colour ? { colour } : undefined })
}
