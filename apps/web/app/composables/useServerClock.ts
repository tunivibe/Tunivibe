/**
 * The API's clock, so a countdown reaches zero at the right moment even when the visitor's
 * clock is wrong (features/home.md, "The band"). Learned in the browser from the `now` of an
 * answer; the time of the request itself is the only error left.
 */
export function useServerClock() {
  const offset = useState<number>('server-clock', () => 0)
  return {
    learn(now: string) {
      if (import.meta.server) return
      const server = Date.parse(now)
      if (!Number.isNaN(server)) offset.value = server - Date.now()
    },
    /** The API's time now, in milliseconds. Reads the clock each time, so a phone that slept is right at once. */
    now: () => Date.now() + offset.value,
  }
}
