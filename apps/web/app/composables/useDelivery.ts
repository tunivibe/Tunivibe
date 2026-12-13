import type { StoreDelivery } from '@tunivibe/schemas'

/** The delivery the checkout shows (features/orders.md): each governorate's area, price and time. */
export function useDelivery() {
  const api = useStoreApi()
  const delivery = ref<StoreDelivery | null>(null)
  const failed = ref(false)
  async function load(): Promise<void> {
    try {
      delivery.value = await api.get<StoreDelivery>('/store/delivery')
      failed.value = false
    } catch {
      failed.value = true
    }
  }
  return { delivery, failed, load }
}
