import { describe, expect, it } from 'vitest';
import {
  bangers,
  busiestMonth,
  byMonth,
  engagement,
  inYear,
  readingMinutes,
  topAuthors,
  validatePersonas,
} from './stats';
import type { Post } from './types';

function post(id: string, over: Partial<Post> = {}): Post {
  return {
    id,
    text: 'one two three',
    createdAt: '2026-03-10T12:00:00Z',
    authorId: 'a1',
    authorHandle: 'alice',
    links: [],
    metrics: { likes: 0, reposts: 0, replies: 0, quotes: 0, views: null },
    ...over,
  };
}

describe('inYear', () => {
  it('keeps only posts written in that year', () => {
    const posts = [post('1'), post('2', { createdAt: '2025-12-31T23:59:59Z' }), post('3', { createdAt: '2026-01-01T00:00:00Z' })];
    expect(inYear(posts, 2026).map((p) => p.id)).toEqual(['1', '3']);
  });
});

describe('months', () => {
  it('counts every month and finds the busiest', () => {
    const posts = [post('1'), post('2'), post('3', { createdAt: '2026-07-01T00:00:00Z' })];
    const months = byMonth(posts);
    expect(months).toHaveLength(12);
    expect(months[2].count).toBe(2);
    expect(busiestMonth(posts)).toEqual({ month: 3, count: 2 });
  });
  it('returns null for an empty pile', () => {
    expect(busiestMonth([])).toBeNull();
  });
});

describe('topAuthors', () => {
  it('ranks by count then handle', () => {
    const posts = [post('1'), post('2', { authorHandle: 'bob' }), post('3', { authorHandle: 'bob' }), post('4', { authorHandle: 'cara' })];
    expect(topAuthors(posts, 2)).toEqual([
      { handle: 'bob', count: 2 },
      { handle: 'alice', count: 1 },
    ]);
  });
});

describe('readingMinutes', () => {
  it('adds text time and a fixed estimate per link', () => {
    const posts = [post('1', { text: 'w '.repeat(460), links: ['https://x.example'] })];
    expect(readingMinutes(posts)).toBe(2 + 7);
  });
});

describe('bangers', () => {
  it('picks by engagement and breaks ties with views', () => {
    const a = post('a', { metrics: { likes: 10, reposts: 0, replies: 0, quotes: 0, views: 5 } });
    const b = post('b', { metrics: { likes: 2, reposts: 4, replies: 0, quotes: 0, views: 1 } });
    const c = post('c', { metrics: { likes: 10, reposts: 0, replies: 0, quotes: 0, views: 9 } });
    expect(engagement(b)).toBe(10);
    expect(bangers([a, b, c], 3).map((p) => p.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('validatePersonas', () => {
  const pile = ['1', '2', '3', '4', '5', '6', '7'].map((id) => post(id));
  it('drops unknown ids, thin personas and reused proof', () => {
    const out = validatePersonas(
      [
        { name: 'Founder', emoji: 'r', postIds: ['1', '2', '3', '4', 'ghost'] },
        { name: 'Runner', emoji: 'r', postIds: ['4', '5', '6'] }, // 4 already used, left with 2
        { name: 'Cook', emoji: 'c', postIds: ['5', '6', '7', '7'] },
      ],
      pile,
    );
    expect(out.map((p) => p.name)).toEqual(['Founder', 'Cook']);
    expect(out[0].postIds).toEqual(['1', '2', '3', '4']);
    expect(out[1].postIds).toEqual(['5', '6', '7']);
  });
});
