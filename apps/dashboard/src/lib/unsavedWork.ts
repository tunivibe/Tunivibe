/**
 * A page with unsaved work registers how to ask before it is lost. The router's own
 * question isn't enough for signing out: by the time the page changes, the person is
 * already signed out.
 */
type Ask = (proceed: () => Promise<void>) => boolean

let ask: Ask | null = null

/** `ask` returns true when it has asked the question: then it calls `proceed` itself, or never. */
export function guardUnsavedWork(guard: Ask): () => void {
  ask = guard
  return () => {
    if (ask === guard) ask = null
  }
}

export async function beforeLosingWork(proceed: () => Promise<void>): Promise<void> {
  if (!ask?.(proceed)) await proceed()
}
