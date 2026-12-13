import type { StoreDelivery } from '@tunivibe/schemas'

/** The delivery the checkout shows (features/orders.md): each governorate's area, price and time. */
export function useDelivery() {
  const api = useStoreApi()
  const delivery = ref<StoreDelivery | null>(null)
  const failed = ref(false)
  async function load(): Promise<void> {
    try {
      // Asked by the browser only, so it waits as the bag does (10 seconds), not as a page drawn on the server
      delivery.value = await api.send<StoreDelivery>('GET', '/store/delivery')
      failed.value = false
    } catch {
      failed.value = true
    }
  }
  return { delivery, failed, load }
}
