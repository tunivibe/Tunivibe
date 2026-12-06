import { resolve } from 'node:path';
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

  it('knows where photos are kept and the address they are served from', () => {
    const local = readEnv({ AUTH_JWT_SECRET: secret });
    expect(local.photosDir).toBe(resolve('storage/photos'));
    expect(local.apiPublicUrl).toBe('http://localhost:4000');
    const server = readEnv({ AUTH_JWT_SECRET: secret, PHOTOS_DIR: '/data/photos', API_PUBLIC_URL: 'https://api.tuni-vibe.com/' });
    expect([server.photosDir, server.apiPublicUrl]).toEqual(['/data/photos', 'https://api.tuni-vibe.com']);
  });

  it('uses secure cookies in production', () => {
    expect(readEnv({ AUTH_JWT_SECRET: secret, NODE_ENV: 'production' }).cookieSecure).toBe(true);
  });
});
