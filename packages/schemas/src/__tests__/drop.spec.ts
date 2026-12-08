import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDropSchema, DROP_LIMITS, dropContentSchema, tunisMoment, tunisParts, updateDropSchema, type DropContent } from '../index'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const drop = (overrides: Partial<DropContent> = {}): DropContent => ({
  name: 'Drop 002',
  introFr: '',
  introEn: '',
  releaseAt: null,
  announced: false,
  productIds: [],
  ...overrides,
})
const issues = (content: DropContent) =>
  dropContentSchema.safeParse(content).error?.issues.map((issue) => [issue.path.join('.'), issue.message]) ?? []

describe.each(['UTC', 'Africa/Tunis', 'America/New_York', 'Asia/Tokyo'])('Tunisian time, on a computer in %s', (zone) => {
  const own = process.env.TZ
  beforeAll(() => {
    process.env.TZ = zone
  })
  afterAll(() => {
    if (own === undefined) delete process.env.TZ
    else process.env.TZ = own
  })

  it.each([
    ['2026-12-18', '18:00', '2026-12-18T17:00:00.000Z'],
    ['2027-01-01', '00:30', '2026-12-31T23:30:00.000Z'],
    ['2026-12-31', '23:59', '2026-12-31T22:59:00.000Z'],
    ['2026-07-01', '18:00', '2026-07-01T17:00:00.000Z'],
    ['2028-02-29', '00:00', '2028-02-28T23:00:00.000Z'],
  ])('%s at %s is %s', (day, hour, moment) => {
    expect(tunisMoment(day, hour)).toBe(moment)
    expect(tunisParts(moment)).toEqual({ day, hour })
  })
})

it.each([
  ['2026-02-30', '18:00'],
  ['2027-02-29', '18:00'],
  ['2026-13-01', '18:00'],
  ['2026-12-18', '24:00'],
  ['2026-12-18', '18:60'],
  ['', '18:00'],
  ['2026-12-18', ''],
  ['12026-12-18', '18:00'],
])('refuses "%s" at "%s"', (day, hour) => expect(tunisMoment(day, hour)).toBeNull())

describe('the content of a drop', () => {
  it('needs only a name, without the spaces around it', () => {
    expect(dropContentSchema.parse(drop({ name: ' Drop 002 ' })).name).toBe('Drop 002')
  })

  it('refuses an empty name', () => expect(issues(drop({ name: '  ' }))).toEqual([['name', 'Indique un nom.']]))

  it.each([
    ['name', DROP_LIMITS.name, 60],
    ['introFr', DROP_LIMITS.intro, 160],
    ['introEn', DROP_LIMITS.intro, 160],
  ] as const)('limits %s to %i characters', (field, limit, expected) => {
    expect(limit).toBe(expected)
    expect(issues(drop({ [field]: 'a'.repeat(limit) }))).toEqual([])
    expect(issues(drop({ [field]: 'a'.repeat(limit + 1) }))).toEqual([[field, `Au plus ${limit} caractères.`]])
  })

  it("can't be announced without a date", () => {
    expect(issues(drop({ announced: true }))).toEqual([['announced', "Choisis d'abord une date."]])
    expect(issues(drop({ announced: true, releaseAt: '2026-12-18T17:00:00.000Z' }))).toEqual([])
  })

  it('comes out on a whole minute, so that two drops can be compared', () => {
    expect(dropContentSchema.safeParse(drop({ releaseAt: '2026-12-18T17:00:30.000Z' })).success).toBe(false)
    expect(dropContentSchema.safeParse(drop({ releaseAt: '2026-12-18T17:00:00.001Z' })).success).toBe(false)
    expect(dropContentSchema.safeParse(drop({ releaseAt: 'vendredi' })).success).toBe(false)
  })

  it('has each hoodie once, and not hundreds of them', () => {
    expect(dropContentSchema.safeParse(drop({ productIds: [uuid(1), uuid(2)] })).success).toBe(true)
    expect(dropContentSchema.safeParse(drop({ productIds: [uuid(1), uuid(1)] })).success).toBe(false)
    expect(dropContentSchema.safeParse(drop({ productIds: Array.from({ length: 200 }, (_, n) => uuid(n)) })).success).toBe(true)
    expect(dropContentSchema.safeParse(drop({ productIds: Array.from({ length: 201 }, (_, n) => uuid(n)) })).success).toBe(false)
  })
})

describe('saving a drop', () => {
  const created = { ...drop(), id: uuid(1), saveId: uuid(2), hides: [] }
  const updated = { ...drop(), version: 3, saveId: uuid(2), hides: [uuid(4)], out: false }

  it('creates with the id the page chose', () => {
    expect(createDropSchema.parse(created)).toEqual(created)
    expect(createDropSchema.safeParse({ ...created, id: 'x' }).success).toBe(false)
  })

  it('updates with the version, and with what the page believed about the release', () => {
    expect(updateDropSchema.parse(updated)).toEqual(updated)
    const { out: _out, ...unsure } = updated
    expect(updateDropSchema.safeParse(unsure).success).toBe(false)
  })

  it('checks the announcement in both', () => {
    expect(createDropSchema.safeParse({ ...created, announced: true }).success).toBe(false)
    expect(updateDropSchema.safeParse({ ...updated, announced: true }).success).toBe(false)
  })
})
