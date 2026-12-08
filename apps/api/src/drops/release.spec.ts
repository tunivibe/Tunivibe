import { outSince, stateOf, statusesOf } from './release.js';

const NOW = new Date('2026-12-18T17:00:00.000Z');
/** A moment this many minutes before now (negative: still to come) */
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);
const DAY = 24 * 60;

const drop = (dates: { releaseAt?: Date | null; releasedAt?: Date | null }, online: number) => ({
  releaseAt: null,
  releasedAt: null,
  ...dates,
  _count: { products: online },
});

describe('whether a drop is out', () => {
  it.each([
    ['without a date', { releaseAt: null }, 1, 'planned'],
    ['a minute before', { releaseAt: ago(-1) }, 1, 'planned'],
    ['at its minute', { releaseAt: ago(0) }, 1, 'out'],
    ['after its minute', { releaseAt: ago(1) }, 1, 'out'],
    ['its time passed with nothing online', { releaseAt: ago(5) }, 0, 'waiting'],
    ['it came out, then lost every hoodie', { releaseAt: ago(5), releasedAt: ago(5) }, 0, 'out'],
  ])('%s', (_title, dates, online, state) => {
    expect(stateOf(drop(dates, online), NOW)).toBe(state);
  });

  it('came out at its planned time, or later when nothing was online', () => {
    expect(outSince(drop({ releaseAt: ago(60) }, 1), NOW)).toEqual(ago(60));
    expect(outSince(drop({ releaseAt: ago(60), releasedAt: ago(20) }, 1), NOW)).toEqual(ago(20));
    expect(outSince(drop({ releaseAt: ago(60) }, 0), NOW)).toBeNull();
    expect(outSince(drop({ releaseAt: ago(-60) }, 1), NOW)).toBeNull();
  });
});

describe('the status of each drop', () => {
  const statuses = (drops: Record<string, ReturnType<typeof drop>>) =>
    Object.fromEntries(statusesOf(Object.entries(drops).map(([id, one]) => ({ id, ...one })), NOW));

  it('shows the last one that came out', () => {
    expect(
      statuses({
        a: drop({ releaseAt: ago(30 * DAY), releasedAt: ago(30 * DAY) }, 3),
        b: drop({ releaseAt: ago(DAY) }, 2),
        c: drop({ releaseAt: ago(-DAY) }, 2),
        d: drop({}, 2),
        e: drop({ releaseAt: ago(10) }, 0),
      }),
    ).toEqual({ a: 'ended', b: 'live', c: 'planned', d: 'undated', e: 'waiting' });
  });

  it('goes back to the previous one when the last one has nothing online any more', () => {
    expect(
      statuses({
        a: drop({ releaseAt: ago(30 * DAY), releasedAt: ago(30 * DAY) }, 1),
        b: drop({ releaseAt: ago(DAY), releasedAt: ago(DAY) }, 0),
      }),
    ).toEqual({ a: 'live', b: 'ended' });
  });

  it('goes by the real release, not the planned one', () => {
    expect(
      statuses({
        a: drop({ releaseAt: ago(5 * DAY), releasedAt: ago(DAY) }, 1),
        b: drop({ releaseAt: ago(3 * DAY) }, 1),
      }),
    ).toEqual({ a: 'live', b: 'ended' });
  });

  it('shows none when nothing is online', () => {
    expect(statuses({ a: drop({ releaseAt: ago(DAY), releasedAt: ago(DAY) }, 0) })).toEqual({ a: 'ended' });
  });
});
