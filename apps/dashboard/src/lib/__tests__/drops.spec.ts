import { describe, expect, it } from 'vitest'
import { releaseDay, releaseHour, releaseIn, releaseWords } from '../drops'

const at = (moment: string) => new Date(moment)
const RELEASE = '2026-12-18T17:00:00.000Z'
/** Half past midnight in Tunisia, still the day before in UTC */
const NEW_YEAR = '2026-12-31T23:30:00.000Z'

describe('the date of a release, in words', () => {
  it('is in Tunisian time', () => {
    expect(releaseDay(RELEASE)).toBe('Ven. 18 déc. 2026')
    expect(releaseHour(RELEASE)).toBe('18:00')
    expect(releaseDay(NEW_YEAR)).toBe('Ven. 1 janv. 2027')
    expect(releaseHour(NEW_YEAR)).toBe('00:30')
  })

  it('gives the year only when it is another one', () => {
    expect(releaseWords(RELEASE, at('2026-12-08T10:00:00Z'))).toBe('vendredi 18 décembre à 18:00')
    expect(releaseWords(NEW_YEAR, at('2026-12-08T10:00:00Z'))).toBe('vendredi 1er janvier 2027 à 00:30')
    // It is already 2027 in Tunisia
    expect(releaseWords(NEW_YEAR, at('2026-12-31T23:10:00Z'))).toBe('vendredi 1er janvier à 00:30')
  })

  it.each([
    ['2026-12-08T10:00:00Z', 'dans 10 jours'],
    ['2026-12-16T10:00:00Z', 'dans 2 jours'],
    ['2026-12-17T10:00:00Z', 'demain'],
    // 00:30 on the 18th in Tunisia
    ['2026-12-17T23:30:00Z', "aujourd'hui"],
    ['2026-12-18T16:59:59Z', "aujourd'hui"],
    ['2026-12-18T17:00:00Z', ''],
    ['2026-12-20T17:00:00Z', ''],
  ])('seen on %s, the release is "%s"', (now, words) => expect(releaseIn(RELEASE, at(now))).toBe(words))
})
