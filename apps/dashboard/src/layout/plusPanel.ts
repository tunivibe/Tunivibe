import { inject, ref, type InjectionKey, type Ref } from 'vue'

/** Whether the phone's "Plus" panel is open, shared by PhoneBars and AdminLayout. */
export const PLUS_OPEN: InjectionKey<Ref<boolean>> = Symbol('plus-open')

export function usePlusOpen(): Ref<boolean> {
  return inject(PLUS_OPEN, () => ref(false), true)
}
