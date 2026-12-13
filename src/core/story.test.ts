import { describe, expect, it } from 'vitest';
import { buildStory, slides } from './story';
import type { Post } from './types';

let n = 0;
const post = (o: Partial<Post> & { createdAt: string }): Post => ({
  id: String(++n), text: 'some words here', authorId: 'a', authorHandle: 'a', links: [],
  metrics: { likes: 0, reposts: 0, replies: 0, quotes: 0, views: null }, ...o,
});

const saves = [
  post({ createdAt: '2026-03-01T00:00:00Z', authorHandle: 'jane', authorName: 'Jane' }),
  post({ createdAt: '2026-03-09T00:00:00Z', authorHandle: 'jane', links: ['https://a.com'] }),
  post({ createdAt: '2025-11-01T00:00:00Z', authorHandle: 'bob' }),
];
const own = [
  post({ createdAt: '2026-02-01T00:00:00Z', metrics: { likes: 10, reposts: 1, replies: 0, quotes: 0, views: 500 } }),
  post({ createdAt: '2026-02-03T00:00:00Z', metrics: { likes: 90, reposts: 5, replies: 2, quotes: 0, views: null } }),
  post({ createdAt: '2025-12-31T00:00:00Z', metrics: { likes: 999, reposts: 0, replies: 0, quotes: 0, views: 1 } }),
];

const base = {
  user: { handle: 'me', name: 'Me', avatar: null },
  saves,
  cap: 200,
  ownPosts: own,
  personas: [],
  lanes: [],
  roast: [],
  links: { total: 1, alive: 1, dead: 0, blocked: 0 },
};

describe('story builder', () => {
  const story = buildStory(base);

  it('states the window honestly', () => {
    expect(story.saves).toMatchObject({ read: 3, cap: 200, capped: false, thisYear: 2 });
    expect(buildStory({ ...base, cap: 3 }).saves.capped).toBe(true);
  });

  it('counts months from this year only and names top accounts', () => {
    expect(story.saves.busiestMonth).toEqual({ month: 3, count: 2 });
    expect(story.saves.topAuthors[0]).toMatchObject({ handle: 'jane', count: 2, name: 'Jane' });
  });

  it('only counts own posts from this year, and sums only known views', () => {
    expect(story.made).toMatchObject({ posts: 2, views: 500, postsWithViews: 1, likes: 100 });
    expect(story.made?.best?.metrics.likes).toBe(10); // ranked by views: the 500 view post beats one with no views
    expect(story.made?.best?.url).toContain('x.com/a/status/');
  });

  it('marks small piles and keeps the slide order', () => {
    expect(story.smallPile).toBe(true);
    expect(slides(story).map((s) => s.kind)).toEqual(['count', 'month', 'accounts', 'forgotten', 'debt', 'turn', 'year', 'banger', 'site', 'share']);
  });

  it('skips the turn when own posts could not be read', () => {
    const s = buildStory({ ...base, ownPosts: null });
    expect(s.made).toBeNull();
    expect(slides(s).map((x) => x.kind)).not.toContain('turn');
  });
});
