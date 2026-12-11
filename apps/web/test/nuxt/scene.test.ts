import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { cameraAt, clamp, follow, mix, pinnedProgress, smooth } from '~/utils/scene'

describe('the motion arithmetic', () => {
  it('clamps, mixes and smooths', () => {
    expect([clamp(-1), clamp(0.5), clamp(2), clamp(5, 0, 3)]).toEqual([0, 0.5, 1, 3])
    expect(mix(10, 20, 0.25)).toBe(12.5)
    expect([smooth(0), smooth(0.5), smooth(1)]).toEqual([0, 0.5, 1])
  })

  it('says how far a pinned section has gone', () => {
    expect(pinnedProgress(0, 3000, 900)).toBe(0)
    expect(pinnedProgress(-1050, 3000, 900)).toBe(0.5)
    expect(pinnedProgress(-5000, 3000, 900)).toBe(1)
    expect(pinnedProgress(400, 3000, 900)).toBe(0)
  })

  it('follows a target at the same pace whatever the frame rate', () => {
    expect(follow(0, 1, 10, 16)).toBeCloseTo(0.148, 3)
    expect(follow(follow(0, 1, 10, 8), 1, 10, 8)).toBeCloseTo(follow(0, 1, 10, 16), 3)
    expect(follow(0.9999, 1, 10, 16)).toBe(1)
  })

  it('moves the camera between its points, the zoom on a log scale', () => {
    const path = [
      { x: 0.5, y: 0.3, zoom: 1 },
      { x: 0.4, y: 0.6, zoom: 4 },
    ]
    expect(cameraAt(path, 0)).toEqual(path[0])
    expect(cameraAt(path, 1)).toEqual(path[1])
    const half = cameraAt(path, 0.5)
    expect(half.zoom).toBeCloseTo(2, 5)
    expect(half.x).toBeCloseTo(0.45, 5)
    // It holds still near each point
    expect(cameraAt(path, 0.05)).toEqual(path[0])
  })
})

describe('a section far from the screen', () => {
  it('does no work while the page scrolls, and settles once when it leaves', async () => {
    const observers: ((entries: { isIntersecting: boolean }[]) => void)[] = []
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) { observers.push(callback) }
      observe() {}
      disconnect() {}
    })
    const frame = vi.fn(() => false)
    const Section = defineComponent({
      setup() {
        const root = ref<HTMLElement | null>(null)
        useScene(root, frame)
        return () => h('section', { ref: root })
      },
    })
    const wrapper = await mountSuspended(Section)
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)))

    window.dispatchEvent(new Event('scroll'))
    await nextFrame()
    expect(frame).not.toHaveBeenCalled()

    observers[0]!([{ isIntersecting: true }])
    await nextFrame()
    window.dispatchEvent(new Event('scroll'))
    await nextFrame()
    const whileNear = frame.mock.calls.length
    expect(whileNear).toBeGreaterThan(0)

    observers[0]!([{ isIntersecting: false }]) // it leaves: one last frame to settle
    await nextFrame()
    window.dispatchEvent(new Event('scroll'))
    await nextFrame()
    expect(frame.mock.calls.length).toBe(whileNear + 1)
    wrapper.unmount()
    vi.unstubAllGlobals()
  })
})
