import { describe, expect, it } from 'vitest';
import { formatRefreshToken, newSecret, parseRefreshToken, safeEqual, sha256 } from './tokens.js';

describe('tokens', () => {
  it('makes long, different secrets', () => {
    const a = newSecret();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newSecret()).not.toBe(a);
  });

  it('hashes with SHA-256', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('compares in constant time, including different lengths', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });

  it('reads back a refresh token and rejects malformed ones', () => {
    expect(parseRefreshToken(formatRefreshToken('abc', 'def'))).toEqual({ sessionId: 'abc', secret: 'def' });
    for (const bad of ['', 'abc', 'abc.', '.def', 'a.b.c']) expect(parseRefreshToken(bad)).toBeNull();
  });
});
