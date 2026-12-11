import type { StoreAnnouncement } from '@tunivibe/schemas'
import { timeLeft } from '~/utils/store-time'

/**
 * The API's time, every second in the browser. On the server and while the page hydrates it
 * is the moment the page was made, so both write the same text.
 */
export function useTicker() {
  const clock = useServerClock()
  const rendered = useState<number>('rendered-at', () => Date.now())
  const now = ref(rendered.value)
  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    const tick = () => {
      now.value = clock.now()
    }
    tick()
    timer = setInterval(tick, 1000)
  })
  onBeforeUnmount(() => clearInterval(timer))
  return now
}

/** Milliseconds left before the next drop; marks `drop-zero` when it is reached. */
export function useCountdown(next: Ref<StoreAnnouncement | null>) {
  const now = useTicker()
  const zero = useState<boolean>('drop-zero', () => false)
  const left = computed(() => (next.value ? timeLeft(next.value.releaseAt, now.value) : 0))
  if (import.meta.client) {
    watch(left, (ms) => {
      if (next.value && ms === 0) zero.value = true
    })
  }
  return { left, zero }
}
