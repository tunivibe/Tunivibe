import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (file: string) => readFileSync(resolve(srcDir, file), 'utf8')
const tokens = read('tokens.css')
const fonts = read('fonts.css')

const valueOf = (name: string) => tokens.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6});`, 'i'))?.[1] ?? ''

/** Relative luminance, then the contrast ratio, as WCAG defines them. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((x, y) => y - x) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

/** The hue, from 0 to 360 degrees. */
function hue(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const range = max - Math.min(r, g, b)
  if (!range) return 0
  const turns = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4
  return turns * 60
}
const hueApart = (one: string, other: string) => {
  const apart = Math.abs(hue(one) - hue(other))
  return Math.min(apart, 360 - apart)
}

describe('tokens.css', () => {
  it.each([
    ['--tv-page', '#F1E9DD'],
    ['--tv-text', '#332824'],
    ['--tv-text-muted', '#6B5A52'],
    ['--tv-border', '#8A796D'],
    ['--tv-divider', '#B9AA98'],
    ['--tv-photo', '#DCD0BE'],
    ['--tv-action', '#9B1B30'],
    ['--tv-on-action', '#F1E9DD'],
    ['--tv-accent', '#9B1B30'],
    ['--tv-error', '#B4441F'],
    ['--tv-warning', '#8F5A1C'],
    ['--tv-success', '#526747'],
    ['--tv-info', '#496984'],
    ['--tv-focus', '#332824'],
    ['--tv-night', '#211513'],
    ['--tv-black', '#0E0909'],
  ])('sets %s to %s', (name, value) => {
    expect(tokens).toMatch(new RegExp(`${name}:\\s*${value};`, 'i'))
  })

  it.each([
    ['--tv-on-action', '--tv-action'],
    ['--tv-on-action', '--tv-accent'],
    ['--tv-accent', '--tv-page'],
    ['--tv-text', '--tv-page'],
    ['--tv-text-muted', '--tv-page'],
    ['--tv-error', '--tv-page'],
    ['--tv-warning', '--tv-page'],
    ['--tv-success', '--tv-page'],
    ['--tv-info', '--tv-page'],
  ])('keeps %s on %s readable, even in small text', (front, back) => {
    expect(contrast(valueOf(front), valueOf(back))).toBeGreaterThanOrEqual(4.5)
  })

  it("draws the selects' arrow in the text colour", () => {
    const arrow = tokens.match(/--tv-select-arrow:\s*url\("([^"]+)"\)/)?.[1] ?? ''
    expect(decodeURIComponent(arrow)).toContain(`stroke='${valueOf('--tv-text')}'`)
  })

  it('shows the focus of a field on its own border, not as an outline around it', () => {
    expect(tokens).toMatch(/select,\s*textarea\):focus-visible\s*\{[^}]*outline:\s*none;[^}]*border-color:\s*var\(--tv-text\)/)
  })

  it("keeps an error's red apart from the brand's crimson, so an error never reads as a button", () => {
    expect(hueApart(valueOf('--tv-error'), valueOf('--tv-action'))).toBeGreaterThanOrEqual(20)
  })

  it('turns motion off when the visitor asks for less motion', () => {
    expect(tokens).toContain('@media (prefers-reduced-motion: reduce)')
  })
})

describe('fonts.css', () => {
  it('never loads fonts from Google', () => {
    expect(fonts).not.toMatch(/googleapis|gstatic/)
  })
})
