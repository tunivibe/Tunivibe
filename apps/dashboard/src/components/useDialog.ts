import { onMounted, watch, type Ref } from 'vue'

/** Opens and closes a native <dialog> with its parent: the browser keeps the focus inside and gives it back after. */
export function useDialog(dialog: Ref<HTMLDialogElement | null>, isOpen: () => boolean): void {
  const follow = () => {
    const element = dialog.value
    if (!element || element.open === isOpen()) return
    if (isOpen()) element.showModal()
    else element.close()
  }
  onMounted(follow)
  watch(isOpen, follow, { flush: 'post' })
}
