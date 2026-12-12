import { heldUntilAfterHold, isHeld } from './holds.js';

const NOW = new Date('2026-12-12T20:00:00.000Z');
const minutes = (count: number) => new Date(NOW.getTime() + count * 60_000);

describe('how long a hold lasts', () => {
  it('lasts 15 minutes the first time', () => {
    expect(heldUntilAfterHold(NOW, null)).toEqual(minutes(15));
  });

  it('never lasts past 30 minutes after the first hold', () => {
    expect(heldUntilAfterHold(NOW, minutes(-10))).toEqual(minutes(15));
    expect(heldUntilAfterHold(NOW, minutes(-20))).toEqual(minutes(10));
  });

  it('is over once those 30 minutes are past', () => {
    expect(heldUntilAfterHold(NOW, minutes(-30))).toBeNull();
    expect(heldUntilAfterHold(NOW, minutes(-45))).toBeNull();
  });
});

describe('whether a line is held', () => {
  it('is held only until its moment', () => {
    expect(isHeld({ heldUntil: minutes(1) }, NOW)).toBe(true);
    expect(isHeld({ heldUntil: NOW }, NOW)).toBe(false);
    expect(isHeld({ heldUntil: minutes(-1) }, NOW)).toBe(false);
    expect(isHeld({ heldUntil: null }, NOW)).toBe(false);
  });
});
