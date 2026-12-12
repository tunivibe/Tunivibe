import type { Size, StoreBag, StoreBagRefusal } from '@tunivibe/schemas'
import { defineStore } from 'pinia'

/** What adding or raising can answer besides the bag: a refusal of the API, too many requests, or no answer. */
export type BagProblem = StoreBagRefusal | { reason: 'tooMany' } | { reason: 'down' }

const SECRET = 'tunivibe-bag'
const LAST = 'tunivibe-bag-last'

/** 32 random bytes, in base64url: the bag's secret, drawn here so a lost answer never leaves a bag behind. */
function drawSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function problemOf(error: unknown): BagProblem {
  const { statusCode, data } = error as { statusCode?: number; data?: unknown }
  if (statusCode === 409 && data && typeof data === 'object' && 'reason' in data) return data as StoreBagRefusal
  if (statusCode === 429) return { reason: 'tooMany' }
  return { reason: 'down' }
}

/**
 * The customer's bag (features/bag.md), kept on the server and reached by a secret in this
 * browser. Drawn in the browser only: the server's pages never know it.
 */
export const useBag = defineStore('bag', () => {
  const api = useStoreApi()
  const clock = useServerClock()
  const bag = ref<StoreBag | null>(null)
  const open = ref(false)
  /** The API didn't answer: the last bag known is shown */
  const down = ref(false)
  /** A change refused, to say next to the bag's lines */
  const message = ref<BagProblem | null>(null)
  let opener: HTMLElement | null = null

  // A browser may refuse its storage (blocked cookies): the bag then lasts as long as the page
  const storage = (): Storage | null => {
    if (!import.meta.client) return null
    try {
      return window.localStorage ?? null
    } catch {
      return null
    }
  }
  const secret = (create: boolean): string | null => {
    const kept = storage()?.getItem(SECRET) ?? null
    if (kept || !create) return kept
    const drawn = drawSecret()
    storage()?.setItem(SECRET, drawn)
    return drawn
  }
  const headers = (value: string) => ({ 'X-Bag': value })

  function remember(answer: StoreBag) {
    bag.value = answer
    down.value = false
    clock.learn(answer.now)
    storage()?.setItem(LAST, JSON.stringify(answer))
  }
  function forget() {
    bag.value = null
    storage()?.removeItem(SECRET)
    storage()?.removeItem(LAST)
  }
  function lastKnown(): StoreBag | null {
    try {
      return JSON.parse(storage()?.getItem(LAST) ?? 'null') as StoreBag | null
    } catch {
      return null
    }
  }

  /** Reads the bag again; a bag the API doesn't know any more is forgotten. */
  async function load(): Promise<void> {
    const value = secret(false)
    if (!value) {
      bag.value = null
      return
    }
    try {
      remember(await api.send<StoreBag>('GET', '/store/bag', undefined, headers(value)))
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode === 404) return forget()
      down.value = true
      bag.value ??= lastKnown()
    }
  }

  /** Adds one piece; null when it was added, otherwise why not. */
  async function add(slug: string, colour: string, size: Size): Promise<BagProblem | null> {
    try {
      remember(await api.send<StoreBag>('POST', '/store/bag/lines', { slug, colour, size }, headers(secret(true)!)))
      message.value = null
      return null
    } catch (error) {
      return problemOf(error)
    }
  }

  async function setQuantity(lineId: string, quantity: number): Promise<void> {
    const value = secret(false)
    if (!value) return
    try {
      remember(await api.send<StoreBag>('PUT', `/store/bag/lines/${lineId}`, { quantity }, headers(value)))
      message.value = null
    } catch (error) {
      message.value = problemOf(error)
    }
  }

  /** Holds the bag again once its hold has ended: opening it, and "Commander". */
  async function hold(): Promise<void> {
    const value = secret(false)
    if (!value || !bag.value?.lines.length) return
    try {
      remember(await api.send<StoreBag>('POST', '/store/bag/hold', undefined, headers(value)))
    } catch (error) {
      message.value = problemOf(error)
    }
  }

  const held = computed(() => bag.value?.heldUntil !== null && bag.value?.heldUntil !== undefined && Date.parse(bag.value.heldUntil) > clock.now())

  /** Opening the bag (the panel or its page): read again, and held again when its hold has ended. */
  async function show(): Promise<void> {
    await load()
    if (!down.value && !held.value) await hold()
  }

  async function openPanel(from?: HTMLElement | null): Promise<void> {
    opener = from ?? (import.meta.client ? (document.activeElement as HTMLElement | null) : null)
    open.value = true
    await show()
  }
  function closePanel(): void {
    open.value = false
    opener?.focus()
    opener = null
  }

  const count = computed(() => bag.value?.count ?? 0)
  /** The pieces of a size the customer holds: never shown sold out to them (features/bag.md). */
  function ownHeld(slug: string, colour: string, size: Size): number {
    return (bag.value?.lines ?? []).reduce(
      (sum, line) => (line.state === 'held' && line.slug === slug && line.colour.key === colour && line.size === size ? sum + line.quantity : sum),
      0,
    )
  }

  return { bag, open, down, message, count, load, add, setQuantity, hold, show, openPanel, closePanel, ownHeld }
})
