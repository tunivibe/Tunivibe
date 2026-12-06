import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './passwords.js';

describe('passwords', () => {
  it('verifies the right password only', async () => {
    const stored = await hashPassword('un mot de passe solide');
    expect(stored).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(await verifyPassword('un mot de passe solide', stored)).toBe(true);
    expect(await verifyPassword('un autre mot de passe', stored)).toBe(false);
  });

  it('hashes the same password differently each time', async () => {
    expect(await hashPassword('x'.repeat(12))).not.toBe(await hashPassword('x'.repeat(12)));
  });

  it('refuses a stored value it does not understand', async () => {
    expect(await verifyPassword('x'.repeat(12), 'pas-un-hash')).toBe(false);
  });
});
