import { onBeforeUnmount, shallowRef, type Ref } from 'vue'

const TICK_MS = 10_000

/**
 * The time, for what a page says about a release: it may come while the page is open.
 * Also right as soon as the tab is looked at again, because browsers slow down hidden ones.
 */
export function useNow(): Readonly<Ref<Date>> {
  const now = shallowRef(new Date())
  const tick = () => {
    now.value = new Date()
  }
  const timer = setInterval(tick, TICK_MS)
  document.addEventListener('visibilitychange', tick)
  onBeforeUnmount(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', tick)
  })
  return now
}
