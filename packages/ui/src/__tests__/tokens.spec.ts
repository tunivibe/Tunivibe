import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (file: string) => readFileSync(resolve(srcDir, file), 'utf8')
const tokens = read('tokens.css')
const fonts = read('fonts.css')

describe('tokens.css', () => {
  it.each([
    ['--tv-page', '#EDE6DA'],
    ['--tv-text', '#0B0B0B'],
    ['--tv-text-muted', '#3A3A3A'],
    ['--tv-border', '#3A3A3A'],
    ['--tv-divider', '#A8A29A'],
    ['--tv-photo', '#D6CFC2'],
    ['--tv-action', '#B3221A'],
    ['--tv-on-action', '#EDE6DA'],
    ['--tv-accent', '#C9281E'],
    ['--tv-focus', '#0B0B0B'],
  ])('sets %s to %s', (name, value) => {
    expect(tokens).toMatch(new RegExp(`${name}:\\s*${value};`, 'i'))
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
