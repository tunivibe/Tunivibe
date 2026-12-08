import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { useNow } from '../useNow'

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-18T16:59:55Z') }))
afterEach(() => vi.useRealTimers())

const Clock = defineComponent({
  setup() {
    const now = useNow()
    return () => h('p', now.value.toISOString())
  },
})

it('follows the clock while the page is open, and stops with it', async () => {
  const wrapper = mount(Clock)
  expect(wrapper.text()).toBe('2026-12-18T16:59:55.000Z')
  await vi.advanceTimersByTimeAsync(10_000)
  expect(wrapper.text()).toBe('2026-12-18T17:00:05.000Z')
  wrapper.unmount()
  expect(vi.getTimerCount()).toBe(0)
})

it('is right as soon as the tab is looked at again', async () => {
  const wrapper = mount(Clock)
  // A browser slows down the timers of a tab nobody looks at
  vi.setSystemTime(new Date('2026-12-18T17:30:00Z'))
  document.dispatchEvent(new Event('visibilitychange'))
  await wrapper.vm.$nextTick()
  expect(wrapper.text()).toBe('2026-12-18T17:30:00.000Z')
  wrapper.unmount()
})
