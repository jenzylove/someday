import { fromXPage, type XPage, type XUser } from '../../src/core/x';
import type { Post } from '../../src/core/types';
import { encrypt, decrypt } from './crypto';
import { env } from './env';
import { sql } from './db';
import { guard, record } from './spend';

const API = 'https://api.x.com/2';
export const X_SCOPES = 'tweet.read users.read bookmark.read bookmark.write offline.access';

export class XError extends Error {
  constructor(public status: number, detail: string) {
    super(`X ${status}: ${detail.slice(0, 300)}`);
  }
}

export interface XTokens {
  access: string;
  refresh: string | null;
  expiresAt: number;
}

export function callbackUrl(): string {
  return `${env.siteUrl}/api/auth/x/callback`;
}

export function authorizeUrl(state: string, challenge: string): string {
  const u = new URL('https://x.com/i/oauth2/authorize');
  u.search = new URLSearchParams({
    response_type: 'code',
    client_id: env.xClientId,
    redirect_uri: callbackUrl(),
    scope: X_SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  return u.toString();
}

async function tokenRequest(body: Record<string, string>): Promise<XTokens> {
  const res = await fetch(`${API}/oauth2/token`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      authorization: `Basic ${Buffer.from(`${env.xClientId}:${env.xClientSecret}`).toString('base64')}`,
    },
    body: new URLSearchParams(body),
  });
  if (!res.ok) throw new XError(res.status, await res.text());
  const t = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
  return {
    access: t.access_token,
    refresh: t.refresh_token ?? null,
    expiresAt: Date.now() + (t.expires_in ?? 7200) * 1000,
  };
}

export function exchangeCode(code: string, verifier: string): Promise<XTokens> {
  return tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: callbackUrl(),
    code_verifier: verifier,
    client_id: env.xClientId,
  });
}

export function sealTokens(t: XTokens): string {
  return encrypt(JSON.stringify(t));
}

/** A working access token for the user, refreshed and stored again when it is about to expire. */
export async function accessTokenFor(userId: string): Promise<string> {
  const rows = await sql()<{ tokens_enc: string | null }>`select tokens_enc from users where id = ${userId}`;
  const raw = rows[0]?.tokens_enc ? decrypt(rows[0].tokens_enc) : null;
  if (!raw) throw new XError(401, 'no stored tokens');
  const tokens = JSON.parse(raw) as XTokens;
  if (tokens.expiresAt - Date.now() > 60_000) return tokens.access;
  if (!tokens.refresh) throw new XError(401, 'token expired and no refresh token');
  const fresh = await tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refresh, client_id: env.xClientId });
  if (!fresh.refresh) fresh.refresh = tokens.refresh;
  await sql()`update users set tokens_enc = ${sealTokens(fresh)} where id = ${userId}`;
  return fresh.access;
}

async function get<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new XError(res.status, await res.text());
  return (await res.json()) as T;
}

export async function me(token: string): Promise<XUser> {
  const r = await get<{ data: XUser }>('/users/me?user.fields=username,name,profile_image_url,description,public_metrics', token);
  return r.data;
}

const POST_FIELDS =
  'tweet.fields=created_at,public_metrics,entities,author_id,note_tweet&expansions=author_id&user.fields=username,name,profile_image_url';

/**
 * Read the user's bookmarks, newest save first, up to `max`. Stops early when it reaches a post
 * already in `stopAt` (used by refresh so only new saves are paid for).
 */
export async function readBookmarks(
  userId: string,
  max: number,
  onPage: (readSoFar: number) => Promise<void>,
  stopAt: Set<string> = new Set(),
): Promise<{ posts: Post[]; reachedKnown: boolean }> {
  const out: Post[] = [];
  let next: string | undefined;
  const price = env.prices.xReadPerPost;
  do {
    const size = Math.min(100, max - out.length);
    await guard(size * price);
    const token = await accessTokenFor(userId);
    const page = await get<XPage>(
      `/users/${userId}/bookmarks?max_results=${Math.max(size, 1)}&${POST_FIELDS}${next ? `&pagination_token=${next}` : ''}`,
      token,
    );
    const posts = fromXPage(page);
    await record('x_read', posts.length * price);
    for (const p of posts) {
      if (stopAt.has(p.id)) return { posts: out, reachedKnown: true };
      out.push(p);
    }
    await onPage(out.length);
    next = page.meta?.next_token;
  } while (next && out.length < max);
  return { posts: out.slice(0, max), reachedKnown: false };
}

/** Most own posts read for this year: more for the app owner, fewer for everyone else to keep reads cheap. */
export function ownPostsCap(handle: string): number {
  return isAppOwner(handle) ? env.maxOwnPosts : env.maxOwnPostsOthers;
}

function isAppOwner(handle: string): boolean {
  return handle.toLowerCase() === (process.env.APP_OWNER_HANDLE || 'Dollar782').toLowerCase();
}

/** Price per own post read. X charges less when the reader owns the developer app (APP_OWNER_HANDLE). */
export function ownReadPrice(handle: string): number {
  return isAppOwner(handle) ? env.prices.xOwnerReadPerPost : env.prices.xReadPerPost;
}

/**
 * The user's own original posts and quotes (no replies, no reposts) written in [start, end), newest first,
 * up to `max`. Every page is checked against the spend guard first.
 */
export async function readOwnPostsFromX(
  userId: string,
  opts: {
    start: string;
    end?: string;
    /** Only posts newer than this id (an incremental read). */
    sinceId?: string;
    max: number;
    price: number;
    onPage?: (readSoFar: number) => Promise<void> | void;
  },
): Promise<Post[]> {
  const out: Post[] = [];
  const seen = new Set<string>();
  let next: string | undefined;
  do {
    const size = Math.min(100, Math.max(5, opts.max - out.length)); // X wants 5 to 100
    await guard(size * opts.price);
    const token = await accessTokenFor(userId);
    const range = opts.sinceId
      ? `since_id=${encodeURIComponent(opts.sinceId)}`
      : `start_time=${opts.start}${opts.end ? `&end_time=${opts.end}` : ''}`;
    const page = await get<XPage>(
      `/users/${userId}/tweets?max_results=${size}&${range}&exclude=replies,retweets&${POST_FIELDS}${next ? `&pagination_token=${next}` : ''}`,
      token,
    );
    const posts = fromXPage(page);
    await record('x_read', posts.length * opts.price);
    for (const p of posts) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
    await opts.onPage?.(out.length);
    next = page.meta?.next_token;
  } while (next && out.length < opts.max);
  return out.slice(0, opts.max);
}

/** Fresh copies of up to 100 posts by id (for current metrics). Posts X no longer returns are left out. */
export async function readPostsById(userId: string, ids: string[], price: number): Promise<Post[]> {
  if (ids.length === 0) return [];
  const list = ids.slice(0, 100);
  await guard(list.length * price);
  const token = await accessTokenFor(userId);
  const page = await get<XPage>(`/tweets?ids=${list.map(encodeURIComponent).join(',')}&${POST_FIELDS}`, token);
  const posts = fromXPage(page);
  await record('x_read', posts.length * price);
  return posts;
}

/** Remove a bookmark on X. True only when X confirms it is gone. */
export async function removeBookmark(userId: string, postId: string): Promise<boolean> {
  await guard(env.prices.xWritePerCall);
  const token = await accessTokenFor(userId);
  const res = await fetch(`${API}/users/${userId}/bookmarks/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${token}` },
  });
  await record('x_write', env.prices.xWritePerCall);
  if (!res.ok) throw new XError(res.status, await res.text());
  const body = (await res.json()) as { data?: { bookmarked?: boolean } };
  return body.data?.bookmarked === false;
}
