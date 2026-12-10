import { ownPostsFromApify, type ApifyItem } from '../../src/core/apify';
import type { Post } from '../../src/core/types';
import { env } from './env';
import { guard, record } from './spend';

const MAX_OWN_POSTS = 300;

/**
 * Read the user's own public posts this year through an Apify X scraper.
 * The default actor takes X advanced search terms; set APIFY_ACTOR to switch actors.
 * Returns null when Apify is not set up or does not answer in time, so the caller can fall back.
 */
export async function readOwnPostsFromApify(handle: string): Promise<Post[] | null> {
  if (!env.apifyToken) return null;
  await guard(MAX_OWN_POSTS * env.prices.apifyPerPost);
  const today = new Date().toISOString().slice(0, 10);
  const input = {
    searchTerms: [`from:${handle} since:2026-01-01 until:${today} -filter:replies -filter:nativeretweets`],
    maxItems: MAX_OWN_POSTS,
    sort: 'Latest',
  };
  const url = `https://api.apify.com/v2/acts/${encodeURIComponent(env.apifyActor)}/run-sync-get-dataset-items?timeout=60`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 70_000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.apifyToken}` },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error('apify', res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const items = (await res.json()) as ApifyItem[];
    await record('apify', items.length * env.prices.apifyPerPost);
    return ownPostsFromApify(Array.isArray(items) ? items : [], handle);
  } catch (err) {
    console.error('apify', err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
