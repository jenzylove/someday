import { coverage, type OwnRead } from '../../src/core/apify';
import { fallbackRoast, mergeRoast, monthsBetween, roastFacts } from '../../src/core/roast';
import { tallyLinks } from '../../src/core/links';
import { inYear, validatePersonas } from '../../src/core/stats';
import { buildStory, MIN_PILE_FOR_PERSONAS, YEAR } from '../../src/core/story';
import type { Post } from '../../src/core/types';
import { findLanes, findPersonas, writeRoast } from './ai';
import { readOwnPostsFromApify } from './apify-api';
import { env } from './env';
import { messages } from './http';
import { checkLinks } from './link-check';
import { BudgetError } from './spend';
import * as store from './store';
import { ownReadPrice, readBookmarks, readOwnPostsFromX, XError } from './x-api';

const LAST_YEAR_X_CAP = 600;
const OWN_POSTS_BUDGET_USD = 4; // most one read may spend on own posts at the X rate

/**
 * The user's own posts.
 * This year: the official X timeline first (complete and exact), Apify month by month if X fails.
 * Last year: Apify month by month as a best effort; when it reads under half the months, the X timeline
 * too if it still fits the per read budget. Null if nothing could be read for this year.
 */
async function ownPosts(userId: string, handle: string, onRead: (readSoFar: number) => void): Promise<OwnRead | null> {
  const price = ownReadPrice(handle);
  const now = new Date();
  const years: OwnRead['years'] = {};
  const posts: Post[] = [];
  const rethrowBudget = (err: unknown, where: string) => {
    if (err instanceof BudgetError) throw err;
    console.error(where, err);
  };

  let spent = 0;
  try {
    const max = env.maxOwnPosts;
    const mine = await readOwnPostsFromX(userId, { start: `${YEAR}-01-01T00:00:00Z`, max, price, onPage: onRead });
    spent += mine.length * price;
    posts.push(...mine);
    years[YEAR] = coverage(mine, YEAR, mine.length >= max, now);
  } catch (err) {
    rethrowBudget(err, 'own posts x');
    try {
      const fromApify = await readOwnPostsFromApify(handle, [YEAR], now);
      if (fromApify?.years[YEAR]) {
        posts.push(...fromApify.posts);
        years[YEAR] = fromApify.years[YEAR];
      }
    } catch (err2) {
      rethrowBudget(err2, 'own posts apify');
    }
  }
  if (!years[YEAR]) return null;

  try {
    const last = await readOwnPostsFromApify(handle, [YEAR - 1], now);
    const got = last?.years[YEAR - 1];
    if (last && got && 12 - got.missingMonths.length >= 6) {
      posts.push(...last.posts);
      years[YEAR - 1] = got;
    } else {
      const cap = Math.min(LAST_YEAR_X_CAP, Math.floor((OWN_POSTS_BUDGET_USD - spent) / price));
      if (cap >= 50) {
        const before = await readOwnPostsFromX(userId, {
          start: `${YEAR - 1}-01-01T00:00:00Z`,
          end: `${YEAR}-01-01T00:00:00Z`,
          max: cap,
          price,
        });
        posts.push(...before);
        years[YEAR - 1] = coverage(before, YEAR - 1, before.length >= cap, now);
      } else if (last && got) {
        // Not enough room for X: keep what Apify read, with its missing months marked.
        posts.push(...last.posts);
        years[YEAR - 1] = got;
      }
    }
  } catch (err) {
    rethrowBudget(err, 'own posts last year');
  }

  const seen = new Set<string>();
  const unique = posts.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
  unique.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { posts: unique, years };
}

/**
 * Read everything for one user and build their story. Writes progress after each step so the app
 * can show it live. `refresh` only pays for saves newer than the ones already stored.
 */
export async function runRead(userId: string, mode: 'full' | 'refresh'): Promise<void> {
  const user = await store.getUser(userId);
  if (!user) return;
  const max = env.maxBookmarks;
  try {
    let step = 'bookmarks';
    await store.setProgress(userId, step, 0, max);

    // Start the slow public read first so it runs while bookmarks load. Once the app is waiting on it,
    // each finished month moves the progress bar (and keeps the run marked as alive).
    let ownSoFar = 0;
    const ownPromise = ownPosts(userId, user.handle, (n) => {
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
    story.roast = mergeRoast(await writeRoast(rf), fallbackRoast(rf));

    await store.saveStory(userId, story);
    await store.markRead(userId);
    await store.setProgress(userId, 'done', saves.length, saves.length);
  } catch (err) {
    console.error('read', err);
    const message =
      err instanceof BudgetError ? messages.full : err instanceof XError ? messages.xDown : messages.generic;
    await store.setProgress(userId, 'error', 0, 0, message);
  }
}
