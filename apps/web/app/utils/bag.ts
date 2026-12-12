import type { StoreBagLine } from '@tunivibe/schemas'
import type { BagProblem } from '~/stores/bag'

/** The text of a refusal (features/bag.md, "Adding"). */
export function bagProblemKey(problem: BagProblem): string {
  switch (problem.reason) {
    case 'taken':
      return 'own' in problem && problem.own ? 'bag.takenOwn' : 'bag.taken'
    case 'sizeLimit':
      return 'bag.sizeLimit'
    case 'bagLimit':
      return 'bag.bagLimit'
    case 'notOnSale':
      return 'bag.gone'
    case 'tooMany':
      return 'bag.tooMany'
    default:
      return 'shop.down'
  }
}

/** A line's state as shown now: a hold that has just ended reads "Plus réservé" before the API is asked again. */
export function shownState(line: StoreBagLine, heldUntil: string | null, now: number): StoreBagLine['state'] {
  return line.state === 'held' && (heldUntil === null || Date.parse(heldUntil) <= now) ? 'notHeld' : line.state
}

/** "14:32": the time left in a hold. */
export function formatHold(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
