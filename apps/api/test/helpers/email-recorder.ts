import type { EmailMessage } from '../../src/email/email.service.js';

/** Stands in for EmailService in tests: keeps every e-mail instead of sending it. */
export class EmailRecorder {
  sent: EmailMessage[] = [];
  failNext = false;
  /** While set, every send waits for it, as a slow Brevo would. */
  gate: Promise<void> | null = null;

  async send(message: EmailMessage): Promise<void> {
    if (this.gate) await this.gate;
    if (this.failNext) {
      this.failNext = false;
      throw new Error('Brevo is down');
    }
    this.sent.push(message);
  }

  /** The secret in the last link sent, from `?jeton=...`. */
  lastToken(): string {
    const text = this.sent.at(-1)?.text ?? '';
    const match = text.match(/jeton=([A-Za-z0-9_-]+)/);
    if (!match) throw new Error('No link in the last e-mail');
    return match[1]!;
  }
}
