import type { Response } from 'express';

export const ACCESS_COOKIE = 'tv_access';
export const REFRESH_COOKIE = 'tv_refresh';
/** The access token lives 15 minutes, the refresh token 30 days (renewed at each use). */
export const ACCESS_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface AuthTokens {
  access: string;
  refresh: string;
}

const base = (secure: boolean) => ({ httpOnly: true, sameSite: 'lax' as const, secure });

/** Both cookies are out of reach of page scripts (HttpOnly) and limited to the API's paths. */
export function setAuthCookies(res: Response, tokens: AuthTokens, secure: boolean): void {
  res.cookie(ACCESS_COOKIE, tokens.access, { ...base(secure), path: '/api', maxAge: ACCESS_TTL_MS });
  res.cookie(REFRESH_COOKIE, tokens.refresh, { ...base(secure), path: '/api/auth', maxAge: REFRESH_TTL_MS });
}

export function clearAuthCookies(res: Response, secure: boolean): void {
  res.clearCookie(ACCESS_COOKIE, { ...base(secure), path: '/api' });
  res.clearCookie(REFRESH_COOKIE, { ...base(secure), path: '/api/auth' });
}
