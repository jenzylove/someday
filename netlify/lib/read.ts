import type { OwnRead } from '../../src/core/apify';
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
import { readBookmarks, readOwnPostsFromX, XError } from './x-api';

/**
 * The user's own posts: Apify month by month for this year and last year first, the official API
 * (this year only) if Apify is missing or every month failed. Null if both fail.
 */
async function ownPosts(userId: string, handle: string, onMonth: (done: number, total: number) => void): Promise<OwnRead | null> {
  try {
    const fromApify = await readOwnPostsFromApify(handle, [YEAR - 1, YEAR], new Date(), onMonth);
    if (fromApify) return fromApify;
  } catch (err) {
    if (err instanceof BudgetError) throw err;
    console.error('own posts apify', err);
  }
  try {
    const posts = await readOwnPostsFromX(userId);
    return { posts, years: { [YEAR]: { cappedMonths: [], missingMonths: [] } } };
  } catch (err) {
    if (err instanceof BudgetError) throw err;
    console.error('own posts', err);
    return null;
  }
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
    const ownPromise = ownPosts(userId, user.handle, (done, total) => {
      if (step === 'posts') store.setProgress(userId, 'posts', done, total).catch(() => {});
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
    await store.setProgress(userId, step, 0, 0);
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
