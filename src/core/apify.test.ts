import { describe, expect, it } from 'vitest';
import items from './fixtures/apify-posts.json';
import { ownPostsFromApify } from './apify';

describe('Apify mapping', () => {
  const posts = ownPostsFromApify(items, 'dollar');

  it('keeps own originals, drops replies, reposts and duplicates', () => {
    expect(posts.map((p) => p.id)).toEqual(['2001', '2004']);
  });

  it('reads metrics under either naming and parses dates', () => {
    expect(posts[0].metrics).toEqual({ likes: 80, reposts: 5, replies: 3, quotes: 1, views: 9000 });
    expect(posts[0].createdAt).toBe('2026-02-10T09:00:00.000Z');
    expect(posts[1].metrics.likes).toBe(12);
    expect(posts[1].metrics.views).toBeNull();
    expect(posts[1].links).toEqual(['https://github.com/dollar/repo']);
  });
});
