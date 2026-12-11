import type { ShopDoor, StoreShop } from '@tunivibe/schemas'

/**
 * The hoodies behind one of the shop's doors, from `/api/store/hoodies` (features/shop.md).
 * A failed request keeps what the page already shows, also when the server drew it: the
 * request never ran in the browser then, so the answer kept is the page's own.
 */
export async function useShop(door: ShopDoor) {
  const api = useStoreApi()
  const key = `shop-${door}`
  const shown = useNuxtData<StoreShop | null>(key)
  const { data, status, refresh } = await useAsyncData<StoreShop | null>(
    key,
    async () => {
      try {
        return await api.get<StoreShop>('/store/hoodies', { for: door })
      } catch {
        return shown.data.value ?? null
      }
    },
    { default: () => null },
  )
  return {
    shop: data,
    /** A request is on its way */
    pending: computed(() => status.value === 'pending'),
    refresh: async () => {
      await refresh()
    },
  }
}
