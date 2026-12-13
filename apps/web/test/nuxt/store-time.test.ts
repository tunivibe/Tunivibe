import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatDropMoment, formatTimeLeft, timeLeft, timeLeftParts } from '~/utils/store-time'

afterEach(() => {
  vi.useRealTimers()
})

describe('the moment of a drop', () => {
  it.each([
    ['2026-12-18T17:00:00.000Z', 'fr', 'long', 'Vendredi 18 décembre à 18:00'],
    ['2026-12-18T17:00:00.000Z', 'fr', 'short', 'Ven. 18 déc. à 18:00'],
    ['2026-12-18T17:00:00.000Z', 'en', 'long', 'Friday 18 December at 18:00'],
    ['2026-12-18T17:00:00.000Z', 'en', 'short', 'Fri 18 Dec at 18:00'],
    ['2026-12-31T23:30:00.000Z', 'fr', 'long', 'Vendredi 1er janvier à 00:30'],
    ['2026-12-31T23:30:00.000Z', 'en', 'short', 'Fri 1 Jan at 00:30'],
    ['2027-05-03T08:05:00.000Z', 'fr', 'short', 'Lun. 3 mai à 09:05'],
  ] as const)('%s in %s (%s) reads %s', (iso, language, form, text) => {
    expect(formatDropMoment(iso, language, form)).toBe(text)
  })
})

describe('the time left', () => {
  it.each([
    [((9 * 24 + 4) * 3600 + 11 * 60 + 56) * 1000, 'fr', '9 j 04 h 11 min 56 s'],
    [((9 * 24 + 4) * 3600 + 11 * 60 + 56) * 1000, 'en', '9 d 04 h 11 min 56 s'],
    [(4 * 3600 + 5) * 1000, 'fr', '4 h 00 min 05 s'],
    [(12 * 60 + 3) * 1000, 'fr', '12 min 03 s'],
    [59_400, 'fr', '59 s'],
    [0, 'fr', '0 s'],
  ] as const)('%i ms left reads %s', (ms, language, text) => {
    expect(formatTimeLeft(ms, language)).toBe(text)
  })

  it('never goes below zero', () => {
    expect(timeLeft('2026-12-18T17:00:00.000Z', Date.parse('2026-12-18T17:00:05Z'))).toBe(0)
    expect(timeLeft('2026-12-18T17:00:00.000Z', Date.parse('2026-12-18T16:59:00Z'))).toBe(60_000)
  })
})

describe("the API's clock", () => {
  it('counts from the API clock, not the computer, even after a sleep', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-18T16:55:00Z') }) // the computer is 5 minutes late
    const clock = useServerClock()
    clock.learn('2026-12-18T17:00:00.000Z')
    expect(timeLeft('2026-12-18T17:00:00.000Z', clock.now())).toBe(0)
    vi.setSystemTime(Date.parse('2026-12-18T17:55:00Z')) // it slept for an hour: the API's clock says 18:00
    expect(timeLeft('2026-12-18T18:00:00.000Z', clock.now())).toBe(0)
    expect(timeLeft('2026-12-18T18:00:01.000Z', clock.now())).toBe(1000)
  })
})

describe('the parts of the time left', () => {
  it('gives each number with its unit, for the band to set them apart', () => {
    expect(timeLeftParts(((9 * 24 + 4) * 3600 + 11 * 60 + 56) * 1000, 'fr')).toEqual([
      { value: '9', unit: 'j' },
      { value: '04', unit: 'h' },
      { value: '11', unit: 'min' },
      { value: '56', unit: 's' },
    ])
    expect(timeLeftParts(59_400, 'en')).toEqual([{ value: '59', unit: 's' }])
  })
})
