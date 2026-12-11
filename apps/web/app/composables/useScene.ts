/**
 * Runs a section's motion while it is within a screen of the viewport: on every frame, and
 * for as long as `frame` says something is still moving. Nothing runs on the server or for a
 * visitor who asks for reduced motion (features/home.md).
 */
export function useScene(target: Ref<HTMLElement | null>, frame: (context: { vh: number; stepMs: number }) => boolean): { wake: () => void } {
  if (import.meta.server) return { wake: () => {} }
  let near = false
  let queued = 0
  let last = 0
  let observer: IntersectionObserver | undefined

  const run = (time: number) => {
    queued = 0
    const stepMs = last && time - last < 200 ? time - last : 16
    last = time
    const moving = frame({ vh: window.innerHeight, stepMs })
    if (moving && near) ask()
  }
  const ask = () => {
    if (!queued) queued = requestAnimationFrame(run)
  }

  onMounted(() => {
    if (!target.value || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    observer = new IntersectionObserver(
      ([entry]) => {
        near = entry?.isIntersecting ?? false
        if (near) ask()
      },
      { rootMargin: '100% 0px' },
    )
    observer.observe(target.value)
    window.addEventListener('scroll', ask, { passive: true })
    window.addEventListener('resize', ask)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    window.removeEventListener('scroll', ask)
    window.removeEventListener('resize', ask)
    if (queued) cancelAnimationFrame(queued)
  })
  /** Something moved besides the page, a pointer for example: run again. */
  return { wake: () => near && ask() }
}
