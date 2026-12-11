import type { StoreHome } from '@tunivibe/schemas'
import { homeMedia } from '~/home/media'

/** What the home page shows, from `/api/store/home`. Without an answer, the page shows what doesn't need it. */
export function useHome() {
  const api = useStoreApi()
  // A failed request keeps what the page already shows: at the release, a phone that just woke may still be
  // reconnecting. Also when the server drew the page: the request never ran in the browser, the answer is the page's
  const shown = useNuxtData<StoreHome | null>('home')
  const { data, refresh } = useAsyncData<StoreHome | null>(
    'home',
    async () => {
      try {
        return await api.get<StoreHome>('/store/home', homeMedia.near ? { near: homeMedia.near.slug } : undefined)
      } catch {
        return shown.data.value ?? null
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

/** A hoodie's page: `/fr/hoodie/<slug>` (features/home.md, "Addresses"), in a colour when the shop chose one. */
export function useHoodiePath() {
  const localePath = useLocalePath()
  return (slug: string, colour?: string) => localePath({ name: 'hoodie-slug', params: { slug }, query: colour ? { colour } : undefined })
}
