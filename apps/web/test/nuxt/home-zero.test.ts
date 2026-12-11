import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import IndexPage from '~/pages/index.vue'
import { homeWithDrop } from '../fixtures/home'

// The band reached zero on another page, then the visitor opened the home page: zero is already true
const band = vi.hoisted(() => ({ refreshed: 0 }))
const asked: string[] = []
mockNuxtImport('useNextDrop', () => () => ({
  next: ref(null),
  zero: ref(true),
  refresh: async () => {
    band.refreshed += 1
  },
}))
mockNuxtImport('useStoreApi', () => () => ({
  get: async (path: string) => {
    asked.push(path)
    const home = homeWithDrop()
    home.shown!.name = asked.length === 1 ? 'Drop 001' : 'Drop 002'
    return home
  },
}))

describe('the home page, opened after zero', () => {
  it('tries again at once, so the band does not stay "est sorti"', async () => {
    const page = await mountSuspended(IndexPage, { route: '/fr/' })
    for (let turn = 0; turn < 6; turn += 1) await flushPromises()
    expect(asked).toEqual(['/store/home', '/store/home'])
    expect(page.get('#drop h2').text()).toBe('Drop 002')
    expect(band.refreshed).toBe(1)
    page.unmount()
  })
})
