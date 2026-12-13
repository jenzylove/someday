import type { Post } from './types';
import { cleanText, isOutsideLink } from './x';

// Apify X scrapers differ slightly in field names. This reads the common ones
// and ignores anything it does not recognise, so a missing field never becomes a made up number.
export type ApifyItem = Record<string, unknown>;

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

function pick(o: ApifyItem, keys: string[]): unknown {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
}

/** True when the item is a reply or a plain repost; those are not the user's own work. */
export function isReplyOrRepost(o: ApifyItem): boolean {
  if (o.isReply === true || o.isRetweet === true || o.isRepost === true) return true;
  if (o.retweetedTweet || o.retweet || o.retweeted_tweet) return true;
  const text = str(pick(o, ['fullText', 'full_text', 'text'])) ?? '';
  return /^RT @/.test(text);
}

function urlsOf(o: ApifyItem): string[] {
  const out: string[] = [];
  const entities = o.entities as { urls?: { expanded_url?: string; expandedUrl?: string }[] } | undefined;
  for (const u of entities?.urls ?? []) {
    const url = u.expanded_url ?? u.expandedUrl;
    if (url) out.push(url);
  }
  return [...new Set(out.filter(isOutsideLink))];
}

/** Map one scraper item to a Post. Returns null when the item has no id or text. */
export function fromApify(o: ApifyItem): Post | null {
  const id = str(pick(o, ['id', 'id_str', 'tweetId']));
  const text = str(pick(o, ['fullText', 'full_text', 'text']));
  if (!id || text === null) return null;
  const author = (o.author ?? o.user ?? {}) as ApifyItem;
  const created = str(pick(o, ['createdAt', 'created_at']));
  const date = created ? new Date(created) : null;
  return {
    id,
    text: cleanText(text),
    createdAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : new Date(0).toISOString(),
    authorId: str(pick(author, ['id', 'id_str', 'userId'])) ?? '',
    authorHandle: str(pick(author, ['userName', 'username', 'screen_name'])),
    authorName: str(pick(author, ['name'])),
    authorAvatar: str(pick(author, ['profilePicture', 'profile_image_url_https', 'profile_image_url'])),
    links: urlsOf(o),
    metrics: {
      likes: num(pick(o, ['likeCount', 'favorite_count', 'likes'])) ?? 0,
      reposts: num(pick(o, ['retweetCount', 'retweet_count', 'reposts'])) ?? 0,
      replies: num(pick(o, ['replyCount', 'reply_count', 'replies'])) ?? 0,
      quotes: num(pick(o, ['quoteCount', 'quote_count', 'quotes'])) ?? 0,
      views: num(pick(o, ['viewCount', 'views', 'impression_count'])),
    },
  };
}

/** Keep only the user's own original posts and quotes, mapped and de duplicated. */
export function ownPostsFromApify(items: ApifyItem[], handle: string): Post[] {
  const seen = new Set<string>();
  const out: Post[] = [];
  for (const item of items) {
    if (isReplyOrRepost(item)) continue;
    const p = fromApify(item);
    if (!p || seen.has(p.id)) continue;
    if (p.authorHandle && p.authorHandle.toLowerCase() !== handle.toLowerCase()) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}

// ---- Month by month reading.
// One search over a whole year only returns the newest few weeks, and each run returns at most about 50 posts.
// So we search one month at a time and, inside a month, walk backwards: the next search ends where the
// oldest post of the last one was written (X search `until_time`), until a search comes back empty.

export interface MonthWindow {
  year: number;
  month: number; // 1 to 12
  start: number; // unix seconds, inclusive
  end: number; // unix seconds, exclusive
}

/** Every month of `year` that has started by `now`, the current month cut at `now`. */
export function monthWindows(year: number, now: Date): MonthWindow[] {
  const out: MonthWindow[] = [];
  const nowSec = Math.floor(now.getTime() / 1000);
  for (let m = 0; m < 12; m++) {
    const start = Date.UTC(year, m, 1) / 1000;
    if (start >= nowSec) break;
    const end = Math.min(Date.UTC(year, m + 1, 1) / 1000, nowSec);
    out.push({ year, month: m + 1, start, end });
  }
  return out;
}

/** X advanced search for one user's own posts written in [since, until). */
export function ownPostsQuery(handle: string, since: number, until: number): string {
  return `from:${handle} since_time:${since} until_time:${until} -filter:replies -filter:nativeretweets`;
}

function itemTime(o: ApifyItem): number | null {
  const created = str(pick(o, ['createdAt', 'created_at']));
  const t = created ? new Date(created).getTime() : NaN;
  return Number.isNaN(t) ? null : Math.floor(t / 1000);
}

/** One search. Resolves to the items, or null when the run failed. */
export type SearchRun = (query: string) => Promise<ApifyItem[] | null>;

export interface MonthResult {
  window: MonthWindow;
  items: ApifyItem[];
  ok: boolean; // false when no search for this month worked
  capped: boolean; // true when we stopped before reaching the start of the month
}

/** Read one month by walking backwards from its end. Never throws. */
export async function readMonth(window: MonthWindow, handle: string, run: SearchRun, maxSteps = 6): Promise<MonthResult> {
  const seen = new Map<string, ApifyItem>();
  let until = window.end;
  let retriedEmpty = false;
  for (let step = 0; step < maxSteps; step++) {
    let items: ApifyItem[] | null;
    try {
      items = await run(ownPostsQuery(handle, window.start, until));
    } catch {
      items = null;
    }
    if (items === null) {
      // A failed run: the month is missing if nothing came back yet, otherwise keep what we have and say so.
      const some = seen.size > 0;
      return { window, items: [...seen.values()], ok: some, capped: some };
    }
    let oldest: number | null = null;
    let fresh = 0;
    for (const item of items) {
      const id = str(pick(item, ['id', 'id_str', 'tweetId']));
      const t = itemTime(item);
      if (!id || t === null || t < window.start || t >= window.end || seen.has(id)) continue;
      seen.set(id, item);
      fresh++;
      if (oldest === null || t < oldest) oldest = t;
    }
    if (fresh === 0 || oldest === null) {
      // Ask once more before calling the month done: an empty answer is cheap and the scraper is not perfect.
      if (!retriedEmpty) {
        retriedEmpty = true;
        continue;
      }
      return { window, items: [...seen.values()], ok: true, capped: false };
    }
    if (oldest <= window.start) return { window, items: [...seen.values()], ok: true, capped: false };
    until = oldest;
  }
  return { window, items: [...seen.values()], ok: true, capped: true };
}

/** Run `fn` over `list` with at most `limit` running at once, results in input order. */
export async function pool<T, R>(list: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await fn(list[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return out;
}

export interface YearRead {
  cappedMonths: number[];
  missingMonths: number[];
}

export interface OwnRead {
  posts: Post[]; // own posts across every year read, newest first
  years: Record<number, YearRead>; // only years where at least one month was read
}

/** Turn month results into own posts and per year notes. Null when not a single month could be read. */
export function collectMonths(results: MonthResult[], handle: string): OwnRead | null {
  if (!results.some((r) => r.ok)) return null;
  const years: Record<number, YearRead> = {};
  for (const r of results) {
    const y = (years[r.window.year] ??= { cappedMonths: [], missingMonths: [] });
    if (!r.ok) y.missingMonths.push(r.window.month);
    else if (r.capped) y.cappedMonths.push(r.window.month);
  }
  for (const year of Object.keys(years).map(Number)) {
    if (!results.some((r) => r.window.year === year && r.ok)) delete years[year];
  }
  const posts = ownPostsFromApify(results.flatMap((r) => r.items), handle).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  return { posts, years };
}

/**
 * True when the actor finished without searching: its free plan "fair use" limit or its busy queue.
 * The run still says SUCCEEDED with 0 items, so only the status message tells it apart from a quiet month.
 */
export function wasSkipped(statusMessage: unknown): boolean {
  const m = typeof statusMessage === 'string' ? statusMessage : '';
  return /fair.use|limit reached|queue busy|upgrade to an apify paid plan/i.test(m) && !/done \(\d+/i.test(m);
}

/**
 * Which months of `year` a newest first read covered. When the read stopped at its cap, the month of the
 * oldest post read is only partly read (capped) and every month before it was not read at all (missing).
 */
export function coverage(posts: Post[], year: number, capped: boolean, now: Date): YearRead {
  if (!capped || posts.length === 0) return { cappedMonths: [], missingMonths: [] };
  const oldest = posts.reduce((m, p) => (p.createdAt < m ? p.createdAt : m), posts[0].createdAt);
  const d = new Date(oldest);
  if (d.getUTCFullYear() !== year) return { cappedMonths: [], missingMonths: [] };
  const month = d.getUTCMonth() + 1;
  const started = monthWindows(year, now).length;
  const missingMonths: number[] = [];
  for (let m = 1; m < month && m <= started; m++) missingMonths.push(m);
  return { cappedMonths: [month], missingMonths };
}
