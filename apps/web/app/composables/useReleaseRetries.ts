import type { Ref } from 'vue'

/**
 * At zero, a page that shows the drop asks again until the new drop is there, without
 * reloading (features/home.md, "The band"): at 0, 5, 15, 30 and 60 seconds. It settles on a
 * change, or after the last try when the drop didn't come out (nothing online). Also when
 * the page opens after zero: the band reached it on another page.
 */
const RETRIES_S = [0, 5, 15, 30, 60]

export interface ReleaseRetries {
  /** From the page's useNextDrop: the countdown reached zero */
  zero: Ref<boolean>
  /** From the page's useNextDrop: asks for the next drop again */
  refreshNext: () => Promise<void>
  /** Asks the page's own route again */
  refresh: () => Promise<void>
  /** The name of the drop the page shows */
  current: () => string | null
}

export function useReleaseRetries({ zero, refreshNext, refresh, current }: ReleaseRetries): void {
  let retries: ReturnType<typeof setTimeout>[] = []

  watch(
    zero,
    (reached) => {
      if (!reached || import.meta.server) return
      const before = current()
      let settled = false
      const settle = async () => {
        settled = true
        retries.forEach(clearTimeout)
        // The band leaves, or announces the next drop
        await refreshNext()
      }
      retries = RETRIES_S.map((seconds, index) =>
        setTimeout(async () => {
          if (settled) return
          await refresh()
          // The drop didn't come out after a minute: the page stays as it was
          if (current() !== before || index === RETRIES_S.length - 1) await settle()
        }, seconds * 1000),
      )
    },
    { immediate: true },
  )
  onBeforeUnmount(() => retries.forEach(clearTimeout))
}
