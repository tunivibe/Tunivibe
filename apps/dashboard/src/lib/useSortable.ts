import Sortable from 'sortablejs'
import { onBeforeUnmount, watch, type Ref } from 'vue'

/** Lets the items of a list be dragged, with the mouse or a finger. Vue stays in charge of the list itself. */
export function useSortable(list: Ref<HTMLElement | null>, draggable: string, onMove: (from: number, to: number) => void): void {
  let sortable: Sortable | null = null
  const stop = () => {
    sortable?.destroy()
    sortable = null
  }
  watch(
    list,
    (element) => {
      stop()
      if (!element) return
      sortable = Sortable.create(element, {
        draggable,
        animation: 160,
        // A finger that stays a moment drags; one that moves at once scrolls the page
        delay: 180,
        delayOnTouchOnly: true,
        touchStartThreshold: 5,
        onEnd({ item, from: parent, oldIndex, oldDraggableIndex, newDraggableIndex }) {
          if (oldIndex === undefined || oldDraggableIndex === undefined || newDraggableIndex === undefined) return
          if (oldDraggableIndex === newDraggableIndex) return
          // Put the element back where Vue believes it is, then change the list
          item.remove()
          parent.insertBefore(item, parent.children[oldIndex] ?? null)
          onMove(oldDraggableIndex, newDraggableIndex)
        },
      })
    },
    { immediate: true, flush: 'post' },
  )
  onBeforeUnmount(stop)
}
