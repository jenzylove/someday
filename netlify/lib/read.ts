import { fallbackRoast, roastFacts } from '../../src/core/roast';
import { tallyLinks } from '../../src/core/links';
import { validatePersonas, topAuthors } from '../../src/core/stats';
import { buildStory, MIN_PILE_FOR_PERSONAS } from '../../src/core/story';
import type { Post } from '../../src/core/types';
import { findLanes, findPersonas, writeRoast } from './ai';
import { readOwnPostsFromApify } from './apify-api';
import { env } from './env';
import { messages } from './http';
import { checkLinks } from './link-check';
import { BudgetError } from './spend';
import * as store from './store';
import { readBookmarks, readOwnPostsFromX, XError } from './x-api';

/** The user's own posts: Apify first, the official API if Apify is missing or fails. Null if both fail. */
async function ownPosts(userId: string, handle: string): Promise<Post[] | null> {
  const fromApify = await readOwnPostsFromApify(handle);
  if (fromApify) return fromApify;
  try {
    return await readOwnPostsFromX(userId);
  } catch (err) {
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
    await store.setProgress(userId, 'bookmarks', 0, max);

    // Start the slow public read first so it runs while bookmarks load.
    const ownPromise = ownPosts(userId, user.handle);

    if (mode === 'refresh') {
      const known = await store.savedIds(userId);
      const { posts } = await readBookmarks(userId, max, (n) => store.setProgress(userId, 'bookmarks', n, max), known);
      await store.storeNewSaves(userId, posts);
    } else {
      const { posts } = await readBookmarks(userId, max, (n) => store.setProgress(userId, 'bookmarks', n, max));
      await store.storeFullPile(userId, posts, posts.length >= max);
    }

    const all = await store.loadSaves(userId);
    const saves: Post[] = all.filter((s) => s.state !== 'let_go');
    const cleared = all.filter((s) => s.state !== 'pile').length;

    const urls = saves.flatMap((p) => p.links);
    await store.setProgress(userId, 'links', 0, urls.length);
    const statuses = await checkLinks(urls);
    const links = tallyLinks([...statuses.values()]);

    await store.setProgress(userId, 'personas', 0, saves.length);
    let personas = saves.length >= MIN_PILE_FOR_PERSONAS ? ((await findPersonas(saves.slice(0, 200))) ?? []) : [];
    personas = validatePersonas(personas, saves, 3);

    await store.setProgress(userId, 'posts', 0, 0);
    const own = await ownPromise;
    if (own) await store.storeOwnPosts(userId, own);
    const lanes = own && own.length >= 4 ? ((await findLanes(own.slice(0, 200))) ?? []) : [];

    await store.setProgress(userId, 'roast', 0, 0);
    const top = topAuthors(saves, 1)[0] ?? null;
    const facts = roastFacts({
      saves: saves.length,
      personas,
      readingMinutes: 0,
      deadLinks: links.dead,
      topAuthor: top,
      ownPosts: own?.length ?? 0,
      cleared,
    });
    const story = buildStory({
      user: { handle: user.handle, name: user.name, avatar: user.avatar_url },
      saves,
      cap: max,
      ownPosts: own,
      personas,
      lanes,
      roast: [],
      links,
    });
    facts.reading_hours = Math.round(story.reading.minutes / 60);
    story.roast = (await writeRoast(facts, personas)) ?? fallbackRoast(facts, personas);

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
