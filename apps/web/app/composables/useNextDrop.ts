import type { StoreAnnouncement, StoreNextDrop } from '@tunivibe/schemas'

/**
 * The next announced drop, for the band and the footer on every page (features/home.md,
 * "The band"). One request shared by both; without an answer there is simply no band.
 * `zero` turns true when its time is reached; the home page then asks for the new drop.
 */
export function useNextDrop() {
  const api = useStoreApi()
  const clock = useServerClock()
  const zero = useState<boolean>('drop-zero', () => false)
  const { data, refresh } = useAsyncData<StoreNextDrop | null>(
    'next-drop',
    async () => {
      try {
        return await api.get<StoreNextDrop>('/store/next-drop')
      } catch {
        return null
      }
    },
    { default: () => null },
  )
  const next = computed<StoreAnnouncement | null>(() => data.value?.next ?? null)

  if (import.meta.client) {
    watch(data, (answer) => answer && clock.learn(answer.now), { immediate: true })
    // Another drop announced: its own countdown starts
    watch(
      () => next.value?.releaseAt,
      () => {
        zero.value = false
      },
    )
  }

  return {
    next,
    zero,
    refresh: async () => {
      await refresh()
    },
  }
}
