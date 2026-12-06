import { resolve } from 'node:path';

/** The API's settings, read and checked once at startup (features/team-sign-in.md). */
export interface Env {
  /** Signs the access tokens; at least 32 characters */
  authJwtSecret: string;
  /** The dashboard's address, for links in e-mails and the Origin check */
  dashboardUrl: string;
  /** Brevo's key; without it e-mails are printed instead of sent */
  brevoApiKey: string | undefined;
  /** Sender of the e-mails, "Name <address>" */
  emailFrom: string;
  /** Cookies only over HTTPS, on the server */
  cookieSecure: boolean;
  /** The folder where photos are kept, as a full path */
  photosDir: string;
  /** The API's own address, for the addresses of photos */
  apiPublicUrl: string;
}

const MIN_SECRET_LENGTH = 32;

export function readEnv(source: Record<string, string | undefined>): Env {
  const authJwtSecret = source.AUTH_JWT_SECRET ?? '';
  if (!authJwtSecret) {
    throw new Error('AUTH_JWT_SECRET is missing: set a random value of at least 32 characters in apps/api/.env');
  }
  if (authJwtSecret.length < MIN_SECRET_LENGTH) {
    throw new Error(`AUTH_JWT_SECRET is too short: use at least ${MIN_SECRET_LENGTH} characters`);
  }
  return {
    authJwtSecret,
    dashboardUrl: (source.DASHBOARD_URL || 'http://localhost:5173').replace(/\/+$/, ''),
    brevoApiKey: source.BREVO_API_KEY || undefined,
    emailFrom: source.EMAIL_FROM || 'TUNIVIBE <noreply@tuni-vibe.com>',
    cookieSecure: source.NODE_ENV === 'production',
    photosDir: resolve(source.PHOTOS_DIR || 'storage/photos'),
    apiPublicUrl: (source.API_PUBLIC_URL || 'http://localhost:4000').replace(/\/+$/, ''),
  };
}

/** Injection token for the checked settings: `@Inject(ENV) env: Env`. */
export const ENV = Symbol('ENV');
