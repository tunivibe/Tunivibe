import { createHash } from 'node:crypto';

/** The bag's secret is never stored: only its SHA-256, as the team's tokens. */
export const hashBagSecret = (secret: string): string => createHash('sha256').update(secret).digest('hex');
