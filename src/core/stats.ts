import type { MonthCount, Persona, Post } from './types';

/** Posts written in the given year (UTC). */
export function inYear(posts: Post[], year: number): Post[] {
  return posts.filter((p) => new Date(p.createdAt).getUTCFullYear() === year);
}

/** How many posts fall in each month, all 12 months returned in order. */
export function byMonth(posts: Post[]): MonthCount[] {
  const counts = new Array(12).fill(0);
  for (const p of posts) counts[new Date(p.createdAt).getUTCMonth()]++;
  return counts.map((count, i) => ({ month: i + 1, count }));
}

/** The month with the most posts, or null when there are none. Ties go to the earlier month. */
export function busiestMonth(posts: Post[]): MonthCount | null {
  if (posts.length === 0) return null;
  return byMonth(posts).reduce((best, m) => (m.count > best.count ? m : best));
}

/** Accounts that appear most often, most first. Ties sorted by handle for stable output. */
export function topAuthors(posts: Post[], n = 3): { handle: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of posts) {
    const key = p.authorHandle ?? p.authorId;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([handle, count]) => ({ handle, count }))
    .sort((a, b) => b.count - a.count || a.handle.localeCompare(b.handle))
    .slice(0, n);
}

const WORDS_PER_MINUTE = 230;
const MINUTES_PER_LINK = 7; // estimate for an article behind a link; labelled as an estimate in the UI

/** Estimated reading time in minutes for a pile: post text plus a fixed estimate per outside link. */
export function readingMinutes(posts: Post[]): number {
  let words = 0;
  let links = 0;
  for (const p of posts) {
    words += p.text.split(/\s+/).filter(Boolean).length;
    links += p.links.length;
  }
  return Math.round(words / WORDS_PER_MINUTE + links * MINUTES_PER_LINK);
}

/** Engagement score used to pick bangers. Reposts and quotes travel further, so they weigh more. */
export function engagement(p: Post): number {
  const m = p.metrics;
  return m.likes + 2 * m.reposts + 2 * m.quotes + m.replies;
}

/** The user's best posts by real engagement, best first. Views break ties. */
export function bangers(posts: Post[], n = 6): Post[] {
  return [...posts]
    .sort((a, b) => engagement(b) - engagement(a) || (b.metrics.views ?? 0) - (a.metrics.views ?? 0))
    .slice(0, n);
}

export const MIN_POSTS_PER_PERSONA = 3;

/**
 * Keep only personas the pile actually supports: drop post ids that are not in the
 * pile, drop duplicates, drop any persona left with fewer than the minimum proof,
 * and never let one post prove two personas.
 */
export function validatePersonas(personas: Persona[], pile: Post[], max = 3): Persona[] {
  const known = new Set(pile.map((p) => p.id));
  const used = new Set<string>();
  const kept: Persona[] = [];
  for (const persona of personas) {
    const ids = [...new Set(persona.postIds)].filter((id) => known.has(id) && !used.has(id));
    if (ids.length < MIN_POSTS_PER_PERSONA) continue;
    ids.forEach((id) => used.add(id));
    kept.push({ ...persona, postIds: ids });
    if (kept.length === max) break;
  }
  return kept.sort((a, b) => b.postIds.length - a.postIds.length);
}
