/**
 * Moves the keyboard focus to the page's content, which starts with its title.
 * Used after choosing a link in a menu that hides itself, so the focus isn't lost.
 */
export function focusMainContent(): void {
  const main = document.querySelector<HTMLElement>('main')
  if (!main) return
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1')
  main.focus()
}
