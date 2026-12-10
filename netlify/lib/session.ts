import { sign, verify } from './crypto';
import { env } from './env';

const SESSION = 'sd_session';
const DAY = 24 * 60 * 60;

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function cookie(name: string, value: string, maxAgeSeconds: number): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSeconds}`];
  if (env.secureCookies) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie(name: string): string {
  return cookie(name, '', 0);
}

interface Session {
  uid: string;
  exp: number;
}

export function sessionCookie(userId: string): string {
  const maxAge = 30 * DAY;
  return cookie(SESSION, sign({ uid: userId, exp: Date.now() + maxAge * 1000 } satisfies Session), maxAge);
}

export function clearSession(): string {
  return clearCookie(SESSION);
}

/** The signed in X user id, or null. */
export function userIdFrom(req: Request): string | null {
  const s = verify<Session>(readCookie(req, SESSION));
  return s && s.exp > Date.now() ? s.uid : null;
}

/** Short lived signed cookie for an OAuth round trip (state and PKCE verifier). */
export function flowCookie(name: string, value: Record<string, string>): string {
  return cookie(name, sign({ ...value, exp: Date.now() + 10 * 60 * 1000 }), 600);
}

export function readFlow(req: Request, name: string): Record<string, string> | null {
  const v = verify<Record<string, string> & { exp: number }>(readCookie(req, name));
  return v && v.exp > Date.now() ? v : null;
}
