import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Where an answer goes, when not to the sender (the shop's contact e-mail) */
  replyTo?: string;
}

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

/** "TUNIVIBE <noreply@tuni-vibe.com>" → { name, email } */
function parseSender(from: string): { name: string; email: string } {
  const match = from.match(/^\s*(.*?)\s*<\s*([^>]+?)\s*>\s*$/);
  return match ? { name: match[1] || 'TUNIVIBE', email: match[2]! } : { name: 'TUNIVIBE', email: from.trim() };
}

/**
 * Sends e-mails through Brevo (D-019). Without BREVO_API_KEY, on a developer's
 * computer, it prints them in the terminal instead, so every flow can be tested.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(@Inject(ENV) private readonly env: Env) {}

  async send(message: EmailMessage): Promise<void> {
    if (!this.env.brevoApiKey) {
      this.logger.log(`[e-mail] to ${message.to} · ${message.subject}\n${message.text}`);
      return;
    }

    const response = await fetch(BREVO_URL, {
      method: 'POST',
      // A Brevo that hangs never holds an e-mail, or the API's stopping, for long
      signal: AbortSignal.timeout(10_000),
      headers: { 'api-key': this.env.brevoApiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: parseSender(this.env.emailFrom),
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
        ...(message.replyTo ? { replyTo: { email: message.replyTo } } : {}),
      }),
    });
    if (!response.ok) {
      throw new Error(`Brevo refused the e-mail (${response.status}): ${await response.text()}`);
    }
  }
}
