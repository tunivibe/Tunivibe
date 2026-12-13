import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../config/env.js';
import { EmailService } from './email.service.js';

const env = (brevoApiKey?: string): Env => ({
  authJwtSecret: 'x'.repeat(32),
  dashboardUrl: 'http://localhost:5173',
  brevoApiKey,
  emailFrom: 'TUNIVIBE <noreply@tuni-vibe.com>',
  cookieSecure: false,
  photosDir: '/tmp/photos',
  apiPublicUrl: 'http://localhost:4000',
});

const message = {
  to: 'sadek@example.tn',
  subject: 'Choisis un nouveau mot de passe TUNIVIBE',
  html: '<p>Lien</p>',
  text: 'Lien : http://localhost:5173/nouveau-mot-de-passe?jeton=abc',
};

describe('EmailService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends through Brevo when a key is set', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', fetch);
    await new EmailService(env('brevo-key')).send(message);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'api-key': 'brevo-key', 'content-type': 'application/json' });
    expect(JSON.parse(init.body as string)).toEqual({
      sender: { name: 'TUNIVIBE', email: 'noreply@tuni-vibe.com' },
      to: [{ email: 'sadek@example.tn' }],
      subject: message.subject,
      htmlContent: message.html,
      textContent: message.text,
    });
  });

  it('gives up on Brevo after 10 seconds', async () => {
    const clock = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(clock.signal);
    // A Brevo that never answers, until the request is given up
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('given up'))))),
    );
    const sending = new EmailService(env('brevo-key')).send(message);
    expect(timeout).toHaveBeenCalledWith(10_000);
    clock.abort();
    await expect(sending).rejects.toThrow('given up');
  });

  it('fails when Brevo refuses the e-mail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"code":"invalid"}', { status: 400 })));
    await expect(new EmailService(env('brevo-key')).send(message)).rejects.toThrow(/Brevo/);
  });

  it('prints the e-mail instead of sending it without a key', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    await new EmailService(env()).send(message);
    expect(fetch).not.toHaveBeenCalled();
    const printed = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(printed).toContain(message.subject);
    expect(printed).toContain('/nouveau-mot-de-passe?jeton=abc');
  });
});
