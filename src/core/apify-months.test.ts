import { describe, expect, it } from 'vitest';
import { collectMonths, monthWindows, ownPostsQuery, pool, readMonth, wasSkipped, type ApifyItem, type SearchRun } from './apify';

const at = (iso: string) => Date.parse(iso) / 1000;
// X style date strings, the way the scraper returns them
const xDate = (sec: number) => new Date(sec * 1000).toUTCString().replace(/^(\w+), (\d+) (\w+) (\d+) (.+) GMT$/, '$1 $3 $2 $5 +0000 $4');
const tweet = (id: string, sec: number): ApifyItem => ({
  type: 'tweet', id, text: `post ${id}`, createdAt: xDate(sec), likeCount: 1, retweetCount: 0, replyCount: 0, quoteCount: 0,
  viewCount: 10, isReply: false, isRetweet: false, author: { userName: 'me', id: '1' },
});

/** A fake scraper over a fixed timeline: newest first, at most `page` per run, honouring since/until_time. */
function fakeRun(all: ApifyItem[], page = 50, quirks: { emptyFirst?: boolean; failAll?: boolean } = {}) {
  const calls: string[] = [];
  let first = true;
  const run: SearchRun = async (q) => {
    calls.push(q);
    if (quirks.failAll) return null;
    if (quirks.emptyFirst && first) {
      first = false;
      return [];
    }
    const since = Number(q.match(/since_time:(\d+)/)![1]);
    const until = Number(q.match(/until_time:(\d+)/)![1]);
    return all
      .filter((i) => {
        const t = Date.parse(String(i.createdAt)) / 1000;
        return t >= since && t < until;
      })
      .sort((a, b) => Date.parse(String(b.createdAt)) - Date.parse(String(a.createdAt)))
      .slice(0, page);
  };
  return { run, calls };
}

describe('month windows', () => {
  it('covers every started month and cuts the current one at now', () => {
    const w = monthWindows(2026, new Date('2026-12-13T10:00:00Z'));
    expect(w).toHaveLength(12);
    expect(w[0]).toMatchObject({ year: 2026, month: 1, start: at('2026-01-01T00:00:00Z'), end: at('2026-02-01T00:00:00Z') });
    expect(w[11].end).toBe(at('2026-12-13T10:00:00Z'));
    expect(monthWindows(2025, new Date('2026-12-13T10:00:00Z'))).toHaveLength(12);
    expect(monthWindows(2027, new Date('2026-12-13T10:00:00Z'))).toHaveLength(0);
  });

  it('builds the search the scraper understands', () => {
    expect(ownPostsQuery('me', 1, 2)).toBe('from:me since_time:1 until_time:2 -filter:replies -filter:nativeretweets');
  });
});

describe('reading one month', () => {
  const w = monthWindows(2026, new Date('2027-01-01T00:00:00Z'))[7]; // August
  // 120 posts across August, six hours apart, plus a September post the scraper should not count
  const aug = Array.from({ length: 120 }, (_, i) => tweet(`a${i}`, w.start + 3600 + i * 6 * 3600 * 0.9));
  const timeline = [...aug, tweet('sep', at('2026-09-01T18:15:15Z'))];

  it('walks backwards past the 50 per run limit and reads the whole month', async () => {
    const { run, calls } = fakeRun(timeline);
    const r = await readMonth(w, 'me', run);
    expect(r.ok).toBe(true);
    expect(r.capped).toBe(false);
    expect(r.items).toHaveLength(120);
    expect(calls.length).toBeGreaterThanOrEqual(3);
  });

  it('marks the month capped when it runs out of steps', async () => {
    const { run } = fakeRun(timeline, 20);
    const r = await readMonth(w, 'me', run, 2);
    expect(r.items).toHaveLength(40);
    expect(r.capped).toBe(true);
  });

  it('asks again once when the scraper answers empty', async () => {
    const { run } = fakeRun(timeline, 50, { emptyFirst: true });
    const r = await readMonth(w, 'me', run);
    expect(r.items).toHaveLength(120);
  });

  it('treats a quiet month as read, not failed', async () => {
    const { run, calls } = fakeRun([]);
    const r = await readMonth(w, 'me', run);
    expect(r).toMatchObject({ ok: true, capped: false, items: [] });
    expect(calls).toHaveLength(2);
  });

  it('reports a failed month as missing instead of throwing', async () => {
    const { run } = fakeRun(timeline, 50, { failAll: true });
    const r = await readMonth(w, 'me', run);
    expect(r).toMatchObject({ ok: false, items: [] });
    const thrower: SearchRun = async () => {
      throw new Error('boom');
    };
    expect((await readMonth(w, 'me', thrower)).ok).toBe(false);
  });
});

describe('collecting months', () => {
  const now = new Date('2026-12-13T00:00:00Z');
  it('merges posts, notes capped and missing months, and drops years with nothing read', async () => {
    const windows = [...monthWindows(2025, now), ...monthWindows(2026, now)];
    const results = windows.map((window) => ({
      window,
      items: window.year === 2026 && window.month === 3 ? [tweet('m3', window.start + 10), { ...tweet('r', window.start + 20), isReply: true }] : [],
      ok: window.year === 2026 && window.month !== 5,
      capped: window.year === 2026 && window.month === 3,
    }));
    const out = collectMonths(results, 'me')!;
    expect(out.posts.map((p) => p.id)).toEqual(['m3']);
    expect(out.posts[0].createdAt).toBe('2026-03-01T00:00:10.000Z');
    expect(out.years[2026]).toEqual({ cappedMonths: [3], missingMonths: [5] });
    expect(out.years[2025]).toBeUndefined();
    expect(collectMonths(results.map((r) => ({ ...r, ok: false })), 'me')).toBeNull();
  });

  it('runs a limited number at once and keeps order', async () => {
    let running = 0;
    let peak = 0;
    const out = await pool([1, 2, 3, 4, 5, 6, 7, 8], 3, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return n * 2;
    });
    expect(out).toEqual([2, 4, 6, 8, 10, 12, 14, 16]);
    expect(peak).toBe(3);
  });
});

describe('skipped runs', () => {
  it('tells a skipped run from a quiet month by its status message', () => {
    expect(wasSkipped('Apify Free plan fair-use limit reached (0 items billed). Limit resets automatically within about 1 hour')).toBe(true);
    expect(wasSkipped('✅ Done (0 tweets) | 🎉 From $0.10/1K')).toBe(false);
    expect(wasSkipped('✅ Done (50 tweets) | upgrade to an Apify paid plan for more')).toBe(false);
    expect(wasSkipped(undefined)).toBe(false);
  });
});

describe('coverage of a capped read', async () => {
  const { coverage } = await import('./apify');
  const p = (createdAt: string) => ({ id: createdAt, text: '', createdAt, authorId: '', authorHandle: 'me', links: [], metrics: { likes: 0, reposts: 0, replies: 0, quotes: 0, views: null } });
  const now = new Date('2026-12-13T00:00:00Z');
  it('marks the oldest month partly read and earlier months missing', () => {
    expect(coverage([p('2026-12-01T00:00:00Z'), p('2026-04-10T00:00:00Z')], 2026, true, now)).toEqual({ cappedMonths: [4], missingMonths: [1, 2, 3] });
    expect(coverage([p('2026-04-10T00:00:00Z')], 2026, false, now)).toEqual({ cappedMonths: [], missingMonths: [] });
  });
});
