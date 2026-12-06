import { describe, expect, it } from 'vitest';
import { readEnv } from './env.js';

const secret = 'x'.repeat(32);

describe('readEnv', () => {
  it('refuses to start without a long enough JWT secret', () => {
    expect(() => readEnv({})).toThrow(/AUTH_JWT_SECRET/);
    expect(() => readEnv({ AUTH_JWT_SECRET: 'court' })).toThrow(/32/);
  });

  it('fills in the local defaults', () => {
    expect(readEnv({ AUTH_JWT_SECRET: secret })).toMatchObject({
      authJwtSecret: secret,
      dashboardUrl: 'http://localhost:5173',
      emailFrom: 'TUNIVIBE <noreply@tuni-vibe.com>',
      brevoApiKey: undefined,
      cookieSecure: false,
    });
  });

  it('uses secure cookies in production', () => {
    expect(readEnv({ AUTH_JWT_SECRET: secret, NODE_ENV: 'production' }).cookieSecure).toBe(true);
  });
});
