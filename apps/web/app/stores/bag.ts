import type { CheckoutField, CheckoutInput, Size, StoreBag, StoreBagRefusal, StoreOrderPlaced, StoreOrderRefusal } from '@tunivibe/schemas'
import { defineStore } from 'pinia'

/**
 * What adding or raising can answer besides the bag: a refusal of the API, too many requests, no answer,
 * or `busy` (a piece is already being added: a double press adds one, and the second says nothing).
 */
export type BagProblem = StoreBagRefusal | { reason: 'tooMany' } | { reason: 'down' } | { reason: 'busy' }

/** What placing an order can answer besides the order (features/orders.md). */
export type OrderProblem = StoreOrderRefusal | { reason: 'tooMany' } | { reason: 'down' } | { reason: 'invalid'; fields: CheckoutField[] }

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
  /** A piece being added */
  const adding = ref(false)
  let opener: HTMLElement | null = null

  // The browser's storage keeps the bag between visits. A browser may refuse it (blocked cookies, a full
  // or private storage): the bag then lives in this page's memory, and lasts as long as the page
  const memory = new Map<string, string>()
  const storage = (): Storage | null => {
    if (!import.meta.client) return null
    try {
      const local = window.localStorage
      local.setItem(`${SECRET}-check`, '1')
      local.removeItem(`${SECRET}-check`)
      return local
    } catch {
      return null
    }
  }
  const read = (key: string): string | null => {
    const local = storage()
    return local ? local.getItem(key) : (memory.get(key) ?? null)
  }
  const write = (key: string, value: string) => {
    const local = storage()
    if (local) local.setItem(key, value)
    else memory.set(key, value)
  }
  const drop = (key: string) => {
    memory.delete(key)
    storage()?.removeItem(key)
  }
  const secret = (create: boolean): string | null => {
    const kept = read(SECRET)
    if (kept || !create) return kept
    const drawn = drawSecret()
    write(SECRET, drawn)
    return drawn
  }
  const headers = (value: string) => ({ 'X-Bag': value })

  function remember(answer: StoreBag) {
    bag.value = answer
    down.value = false
    clock.learn(answer.now)
    write(LAST, JSON.stringify(answer))
  }
  function forget() {
    bag.value = null
    drop(SECRET)
    drop(LAST)
  }
  function lastKnown(): StoreBag | null {
    try {
      return JSON.parse(read(LAST) ?? 'null') as StoreBag | null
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

  /** After a change got no answer: the shop may have made it all the same, so the bag is read again. */
  async function afterFailure(problem: BagProblem): Promise<BagProblem> {
    if (problem.reason === 'down') await load()
    return problem
  }

  /** Adds one piece; null when it was added, otherwise why not. */
  async function add(slug: string, colour: string, size: Size): Promise<BagProblem | null> {
    if (adding.value) return { reason: 'busy' }
    adding.value = true
    try {
      remember(await api.send<StoreBag>('POST', '/store/bag/lines', { slug, colour, size }, headers(secret(true)!)))
      message.value = null
      return null
    } catch (error) {
      return await afterFailure(problemOf(error))
    } finally {
      adding.value = false
    }
  }

  async function setQuantity(lineId: string, quantity: number): Promise<void> {
    const value = secret(false)
    if (!value) return
    try {
      remember(await api.send<StoreBag>('PUT', `/store/bag/lines/${lineId}`, { quantity }, headers(value)))
      message.value = null
    } catch (error) {
      message.value = await afterFailure(problemOf(error))
    }
  }

  /** Holds the bag again once its hold has ended: opening it, and "Commander". */
  async function hold(): Promise<void> {
    const value = secret(false)
    if (!value || !bag.value?.lines.length) return
    try {
      remember(await api.send<StoreBag>('POST', '/store/bag/hold', undefined, headers(value)))
    } catch (error) {
      message.value = await afterFailure(problemOf(error))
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
  /** Closes the panel; the focus goes back to what opened it, unless the page changed. */
  function closePanel(giveFocusBack = true): void {
    open.value = false
    if (giveFocusBack) opener?.focus()
    opener = null
  }

  /**
   * Places the order from the bag (features/orders.md). Placed, the bag is empty; refused because the
   * bag changed, it shows the bag the API sent.
   */
  async function placeOrder(input: CheckoutInput): Promise<{ placed: StoreOrderPlaced } | { problem: OrderProblem }> {
    const value = secret(false)
    if (!value) return { problem: { reason: 'bagChanged', bag: { now: new Date().toISOString(), heldUntil: null, lines: [], count: 0, subtotalMillimes: 0 } } }
    try {
      const placed = await api.send<StoreOrderPlaced>('POST', '/store/orders', input, headers(value))
      if (bag.value) remember({ ...bag.value, heldUntil: null, lines: [], count: 0, subtotalMillimes: 0 })
      return { placed }
    } catch (error) {
      const { statusCode, data } = error as { statusCode?: number; data?: { reason?: string; bag?: StoreBag; issues?: { path: string }[] } }
      if (statusCode === 409 && data?.reason) {
        if (data.reason === 'bagChanged' && data.bag) remember(data.bag)
        return { problem: data as StoreOrderRefusal }
      }
      if (statusCode === 429) return { problem: { reason: 'tooMany' } }
      if (statusCode === 400 && data?.issues) return { problem: { reason: 'invalid', fields: data.issues.map((issue) => issue.path as CheckoutField) } }
      return { problem: { reason: 'down' } }
    }
  }

  const count = computed(() => bag.value?.count ?? 0)
  /** The pieces of a size the customer holds: never shown sold out to them (features/bag.md). */
  function ownHeld(slug: string, colour: string, size: Size): number {
    return (bag.value?.lines ?? []).reduce(
      (sum, line) => (line.state === 'held' && line.slug === slug && line.colour.key === colour && line.size === size ? sum + line.quantity : sum),
      0,
    )
  }

  return { bag, open, down, message, count, load, add, setQuantity, hold, show, openPanel, closePanel, ownHeld, placeOrder }
})
