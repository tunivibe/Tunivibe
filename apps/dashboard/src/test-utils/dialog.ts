/** jsdom has the <dialog> element but not its methods: just enough of them for the tests. */
export function installDialog(): void {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}

/** What the browser does when Escape is pressed in an open dialog. */
export function pressEscape(dialog: Element): void {
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
}
