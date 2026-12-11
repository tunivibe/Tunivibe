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

describe('tokens.css', () => {
  it.each([
    ['--tv-page', '#EDE6DA'],
    ['--tv-text', '#342B29'],
    ['--tv-text-muted', '#5F514C'],
    ['--tv-border', '#5F514C'],
    ['--tv-divider', '#AFA598'],
    ['--tv-photo', '#DCD3C3'],
    ['--tv-action', '#722F37'],
    ['--tv-on-action', '#EDE6DA'],
    ['--tv-accent', '#722F37'],
    ['--tv-error', '#B93A32'],
    ['--tv-warning', '#955816'],
    ['--tv-success', '#4E6A41'],
    ['--tv-info', '#426387'],
    ['--tv-focus', '#342B29'],
    ['--tv-night', '#1E1614'],
    ['--tv-black', '#0D0A09'],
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

  it('turns motion off when the visitor asks for less motion', () => {
    expect(tokens).toContain('@media (prefers-reduced-motion: reduce)')
  })
})

describe('fonts.css', () => {
  it('never loads fonts from Google', () => {
    expect(fonts).not.toMatch(/googleapis|gstatic/)
  })
})
