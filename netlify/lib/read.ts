import { coverage, type OwnRead } from '../../src/core/apify';
import { fallbackRoast, mergeRoast, MONTHS, monthsBetween, roastFacts, type RoastMaterial } from '../../src/core/roast';
import { savePage } from './page-build';
import type { PageData } from './page-data';
import { tallyLinks } from '../../src/core/links';
import { inYear, validatePersonas } from '../../src/core/stats';
import { biggest, buildStory, MIN_PILE_FOR_PERSONAS, YEAR, type Story } from '../../src/core/story';
import type { Post } from '../../src/core/types';
import { findLanes, findPersonas, writeRoast } from './ai';
import { readOwnPostsFromApify } from './apify-api';
import { env } from './env';
import { messages } from './http';
import { checkLinks } from './link-check';
import { BudgetError, forUser, UserCapError } from './spend';
import * as store from './store';
import { ownPostsCap, ownReadPrice, readBookmarks, readOwnPostsFromX, readPostsById, XError } from './x-api';

const REFRESH_TOP = 20; // own posts whose metrics are read again on an incremental read

interface OwnResult extends OwnRead {
  /** Last year's totals kept from the stored story, so 2025 is never paid for twice. */
  lastYear?: Story['lastYear'];
  incremental: boolean;
  source: 'x' | 'apify';
}

/**
 * The user's own posts.
 * This year: the official X timeline. The first read takes the whole year (up to the cap); later reads only
 * ask for posts newer than the newest one stored, merge, and read fresh metrics for the top 20 posts.
 * Apify month by month is the fallback if X fails. Last year: Apify only, best effort, and only when no
 * last year result is stored yet. Null if nothing could be read for this year.
 */
async function ownPosts(
  userId: string,
  handle: string,
  prior: { story: Story | null; own: Post[] },
  onRead: (readSoFar: number) => void,
): Promise<OwnResult | null> {
  const price = ownReadPrice(handle);
  const max = ownPostsCap(handle);
  const now = new Date();
  const years: OwnRead['years'] = {};
  let posts: Post[] = [];
  let incremental = false;
  let source: 'x' | 'apify' = 'x';
  const rethrowBudget = (err: unknown, where: string) => {
    if (err instanceof BudgetError) throw err;
    console.error(where, err);
  };

  const stored = prior.own.filter((p) => new Date(p.createdAt).getUTCFullYear() === YEAR);
  const canGrow = prior.story?.ownRead?.source === 'x' && prior.story.ownRead.year === YEAR;
  try {
    if (canGrow) {
      const newest = stored[0]?.id; // loadOwnPosts returns newest first
      const fresh = await readOwnPostsFromX(userId, {
        start: `${YEAR}-01-01T00:00:00Z`,
        sinceId: newest,
        max,
        price,
        onPage: (n) => onRead(stored.length + n),
      });
      if (fresh.length >= max) {
        // So many new posts that there may be a gap: treat it as a fresh full read.
        posts = fresh;
        years[YEAR] = coverage(fresh, YEAR, true, now);
      } else {
        incremental = true;
        posts = mergeOwn(fresh, stored);
        const before = prior.story?.madeMonths;
        years[YEAR] = { cappedMonths: before?.cappedMonths ?? [], missingMonths: before?.missingMonths ?? [] };
        try {
          const top = biggest(posts).slice(0, REFRESH_TOP).map((p) => p.id);
          const updated = new Map((await readPostsById(userId, top, price)).map((p) => [p.id, p]));
          posts = posts.map((p) => (updated.has(p.id) ? { ...p, metrics: updated.get(p.id)!.metrics } : p));
        } catch (err) {
          rethrowBudget(err, 'own posts metrics');
        }
      }
    } else {
      posts = await readOwnPostsFromX(userId, { start: `${YEAR}-01-01T00:00:00Z`, max, price, onPage: onRead });
      years[YEAR] = coverage(posts, YEAR, posts.length >= max, now);
    }
  } catch (err) {
    rethrowBudget(err, 'own posts x');
    try {
      const fromApify = await readOwnPostsFromApify(handle, [YEAR], now);
      if (fromApify?.years[YEAR]) {
        source = 'apify';
        posts = fromApify.posts;
        years[YEAR] = fromApify.years[YEAR];
      }
    } catch (err2) {
      rethrowBudget(err2, 'own posts apify');
    }
  }
  if (!years[YEAR]) return null;

  // Last year: keep a stored result; otherwise Apify, best effort.
  const kept = prior.story?.lastYear;
  if (kept && kept.year === YEAR - 1) {
    return { posts, years, lastYear: kept, incremental, source };
  }
  try {
    const last = await readOwnPostsFromApify(handle, [YEAR - 1], now);
    const got = last?.years[YEAR - 1];
    if (last && got) {
      posts = mergeOwn(posts, last.posts);
      years[YEAR - 1] = got;
    }
  } catch (err) {
    rethrowBudget(err, 'own posts last year');
  }
  return { posts, years, incremental, source };
}

/** Both lists merged, newer copies first, no repeats, newest post first. */
function mergeOwn(newer: Post[], older: Post[]): Post[] {
  const seen = new Set<string>();
  return [...newer, ...older]
    .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Read everything for one user and build their story. Writes progress after each step so the app
 * can show it live. `refresh` only pays for saves newer than the ones already stored.
 */
export async function runRead(userId: string, mode: 'full' | 'refresh'): Promise<void> {
  return forUser(userId, () => readFor(userId, mode));
}

async function readFor(userId: string, mode: 'full' | 'refresh'): Promise<void> {
  const user = await store.getUser(userId);
  if (!user) return;
  const max = env.maxBookmarks;
  try {
    let step = 'bookmarks';
    await store.setProgress(userId, step, 0, max);

    // Start the slow public read first so it runs while bookmarks load. Once the app is waiting on it,
    // each finished month moves the progress bar (and keeps the run marked as alive).
    let ownSoFar = 0;
    const prior = { story: await store.getStory(userId), own: await store.loadOwnPosts(userId) };
    const ownPromise = ownPosts(userId, user.handle, prior, (n) => {
      ownSoFar = n;
      if (step === 'posts') store.setProgress(userId, 'posts', n, 0).catch(() => {});
    });
    ownPromise.catch(() => {}); // handled when awaited below

    let read: number;
    if (mode === 'refresh') {
      const known = await store.savedIds(userId);
      const { posts } = await readBookmarks(userId, max, (n) => store.setProgress(userId, 'bookmarks', n, max), known);
      await store.storeNewSaves(userId, posts);
      read = posts.length;
    } else {
      const { posts } = await readBookmarks(userId, max, (n) => store.setProgress(userId, 'bookmarks', n, max));
      await store.storeFullPile(userId, posts, posts.length >= max);
      read = posts.length;
    }
    await store.setProgress(userId, 'bookmarks', read, read);

    const all = await store.loadSaves(userId);
    const saves: Post[] = all.filter((s) => s.state !== 'let_go');
    const pile: Post[] = all.filter((s) => s.state === 'pile');
    const cleared = all.filter((s) => s.state !== 'pile').length;

    const urls = saves.flatMap((p) => p.links);
    step = 'links';
    await store.setProgress(userId, step, 0, urls.length);
    const statuses = await checkLinks(urls);
    const links = tallyLinks([...statuses.values()]);

    step = 'personas';
    await store.setProgress(userId, step, 0, saves.length);
    let personas = saves.length >= MIN_PILE_FOR_PERSONAS ? ((await findPersonas(saves.slice(0, 200))) ?? []) : [];
    personas = validatePersonas(personas, saves, 3);

    step = 'posts';
    await store.setProgress(userId, step, ownSoFar, 0);
    const ownRead = await ownPromise;
    const ownAll = ownRead?.posts ?? null;
    const ownThisYear = ownAll ? inYear(ownAll, YEAR) : null;
    if (ownThisYear) await store.storeOwnPosts(userId, ownThisYear);
    const lanes = ownThisYear && ownThisYear.length >= 4 ? ((await findLanes(ownThisYear.slice(0, 200))) ?? []) : [];

    step = 'roast';
    await store.setProgress(userId, step, 0, 0);
    const now = new Date();
    const story = buildStory({
      user: { handle: user.handle, name: user.name, avatar: user.avatar_url },
      saves,
      pile,
      cap: max,
      ownPosts: ownAll,
      ownYears: ownRead?.years ?? null,
      personas,
      lanes,
      roast: [],
      links,
      now,
    });
    if (ownRead?.lastYear) story.lastYear = ownRead.lastYear;
    if (ownRead) story.ownRead = { source: ownRead.source, year: YEAR, at: now.toISOString() };
    const oldest = story.forgotten?.[0] ?? null;
    const rf = roastFacts({
      year: story.year,
      saves: saves.length,
      savesThisYear: story.saves.thisYear,
      busiestSaveMonth: story.saves.busiestMonth,
      topAuthor: story.saves.topAuthors[0] ?? null,
      personas,
      readingMinutes: story.reading.minutes,
      deadLinks: links.dead,
      linksTotal: links.total,
      cleared,
      bookmarksCapped: story.saves.capped,
      oldestForgotten: oldest ? { months: monthsBetween(new Date(oldest.createdAt), now), authorHandle: oldest.authorHandle } : null,
      own: story.made
        ? {
            posts: story.made.posts,
            views: story.made.views,
            likes: story.made.likes,
            bestLikes: story.made.best?.metrics.likes ?? null,
            busiestMonth: story.made.busiestMonth,
            cappedMonths: (story.madeMonths?.cappedMonths.length ?? 0) + (story.madeMonths?.missingMonths?.length ?? 0),
          }
        : null,
      lastYear: story.lastYear
        ? { posts: story.lastYear.posts, views: story.lastYear.views, likes: story.lastYear.likes, cappedMonths: story.lastYear.cappedMonths.length + (story.lastYear.missingMonths?.length ?? 0) }
        : null,
    });
    const byId = new Map(saves.map((p) => [p.id, p]));
    const material: RoastMaterial = {
      personas: personas.map((p) => ({
        name: p.name,
        saved: p.postIds.slice(0, 4).map((id) => byId.get(id)?.text.slice(0, 220) ?? '').filter(Boolean),
      })),
      topAuthor: story.saves.topAuthors[0] ? `@${story.saves.topAuthors[0].handle}` : null,
      forgotten: oldest ? { author: oldest.authorHandle ? `@${oldest.authorHandle}` : null, text: oldest.text.slice(0, 220) } : null,
      bestPost: story.made?.best ? { text: story.made.best.text.slice(0, 300) } : null,
      topPosts: (story.made?.bangers ?? []).slice(0, 6).map((p) => p.text.slice(0, 220)),
      lanes: lanes.map((l) => l.name),
      busiestPostMonth: story.made?.busiestMonth ? MONTHS[story.made.busiestMonth.month - 1] : null,
    };
    const written = await writeRoast(rf, material);
    story.roast = mergeRoast(written?.lines ?? null, fallbackRoast(rf));
    story.notes = written?.notes ?? {};
    story.readAt = now.toISOString();

    await store.saveStory(userId, story);
    await store.markRead(userId);
    // A portfolio page built from the old story is rebuilt now, so its numbers and bio match the new story.
    const page = await store.getPageByUser<PageData>(userId);
    if (page) await savePage(userId).catch((err) => console.error('page rebuild', err));
    await store.setProgress(userId, 'done', saves.length, saves.length);
  } catch (err) {
    console.error('read', err);
    const message =
      err instanceof UserCapError ? messages.userCap : err instanceof BudgetError ? messages.full : err instanceof XError ? messages.xDown : messages.generic;
    await store.setProgress(userId, 'error', 0, 0, message);
  }
}
