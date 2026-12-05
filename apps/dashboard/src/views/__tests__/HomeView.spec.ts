import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import HomeView from '../HomeView.vue'

describe('HomeView', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the API and database status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 'ok', database: 'up' }), { status: 200 }),
      ),
    )
    const wrapper = mount(HomeView)
    await flushPromises()
    expect(wrapper.text()).toContain('API: ok · database: up')
  })

  it('says so when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const wrapper = mount(HomeView)
    await flushPromises()
    expect(wrapper.text()).toContain('API not reachable')
  })
})
