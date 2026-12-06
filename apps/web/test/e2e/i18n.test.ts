import { fileURLToPath } from 'node:url'
import { $fetch, setup, url } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)) })

const get = (path: string) => fetch(url(path), { redirect: 'manual' })

describe('the store in French and English', () => {
  it('opens the store in French', async () => {
    const res = await get('/')
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/fr/')
  })

  it('sends an address without a language to French, keeping the query', async () => {
    const res = await get('/notre-histoire?ref=ig')
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/fr/notre-histoire?ref=ig')
  })

  it.each([
    ['/fr/', 'fr'],
    ['/en/', 'en'],
  ])('%s is in its language', async (path, lang) => {
    expect(await $fetch<string>(path)).toMatch(new RegExp(`<html[^>]* lang="${lang}`))
  })

  it('uses its own words in each language', async () => {
    expect((await get('/en/our-story')).status).toBe(200)
    expect((await get('/en/notre-histoire')).status).toBe(404)
    expect((await get('/fr/aide/guide-des-tailles')).status).toBe(200)
    expect((await get('/en/help/size-guide')).status).toBe(200)
  })

  it('tells search engines where the other language is', async () => {
    const html = await $fetch<string>('/fr/notre-histoire')
    const english = html.match(/<link[^>]*hreflang="en"[^>]*>/)?.[0]
    expect(english).toContain('rel="alternate"')
    expect(english).toContain('href="http://localhost:3000/en/our-story"')
  })

  it('renders the frame in English', async () => {
    const html = await $fetch<string>('/en/')
    expect(html).toContain('New drop')
    expect(html).toContain('Terms of sale')
  })

  it('redirects an address that only starts like /api', async () => {
    const res = await get('/api-docs')
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/fr/api-docs')
  })

  it('sends a capitalised language to its lowercase address', async () => {
    const res = await get('/FR/homme?ref=ig')
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/fr/homme?ref=ig')
  })

  it('serves the TUNIVIBE tab icon and no framework icon', async () => {
    // Nuxt answers /favicon.ico with a blank placeholder once the framework's own icon is gone
    const legacy = await get('/favicon.ico')
    expect((await legacy.arrayBuffer()).byteLength).toBeLessThan(200)
    const html = await $fetch<string>('/fr/')
    expect(html).toMatch(/<link[^>]*rel="icon"[^>]*href="\/favicon.svg"/)
    const icon = await $fetch<string>('/favicon.svg', { responseType: 'text' })
    expect(icon).toContain('<path')
    expect(icon).not.toContain('<text')
    expect(icon).toMatch(/<rect[^>]*fill="#722F37"/)
  })
})
