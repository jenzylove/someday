import { describe, expect, it } from 'vitest';
import { buildStory, forgottenSaves, yearTotals } from './story';
import type { Post } from './types';

let n = 0;
const post = (createdAt: string, likes = 0, views: number | null = null, authorHandle = 'a'): Post => ({
  id: String(++n), text: 'words', createdAt, authorId: 'x', authorHandle, links: [],
  metrics: { likes, reposts: 0, replies: 0, quotes: 0, views },
});
const now = new Date('2026-12-13T12:00:00Z');

describe('forgotten saves', () => {
  it('keeps pile saves 90 or more days old, oldest first, at most 3', () => {
    const pile = [
      post('2026-12-01T00:00:00Z'),
      post('2026-09-14T12:00:00Z'), // exactly 90 days
      post('2025-02-01T00:00:00Z'),
      post('2026-05-01T00:00:00Z'),
      post('2026-09-20T00:00:00Z'), // 84 days
      post('2026-01-01T00:00:00Z'),
    ];
    expect(forgottenSaves(pile, now).map((p) => p.createdAt)).toEqual([
      '2025-02-01T00:00:00Z', '2026-01-01T00:00:00Z', '2026-05-01T00:00:00Z',
    ]);
    expect(forgottenSaves(pile, now, 10)).toHaveLength(4);
  });
});

describe('own post depth', () => {
  const own = [
    post('2026-01-05T09:00:00Z', 10, 100),
    post('2026-01-20T21:00:00Z', 50, null),
    post('2026-06-02T08:00:00Z', 5, 1000),
    post('2025-03-03T00:00:00Z', 7, 70),
    post('2025-03-04T00:00:00Z', 90, 900),
  ];
  const base = {
    user: { handle: 'me', name: null, avatar: null },
    saves: [post('2026-01-01T00:00:00Z', 0, null, 'jane'), post('2026-11-30T00:00:00Z', 0, null, 'bob')],
    cap: 200,
    ownPosts: own,
    personas: [],
    lanes: [],
    roast: [],
    links: { total: 0, alive: 0, dead: 0, blocked: 0 },
    now,
  };

  it('fills the timeline, months and last year from the fuller read', () => {
    const s = buildStory({ ...base, ownYears: { 2025: { cappedMonths: [3], missingMonths: [12, 1] }, 2026: { cappedMonths: [6, 1], missingMonths: [9] } } });
    expect(s.made?.posts).toBe(3);
    expect(s.timeline).toEqual([
      { t: '2026-01-05T09:00:00Z', views: 100, likes: 10 },
      { t: '2026-01-20T21:00:00Z', views: null, likes: 50 },
      { t: '2026-06-02T08:00:00Z', views: 1000, likes: 5 },
    ]);
    expect(s.madeMonths?.months[0]).toEqual({ month: 1, count: 2 });
    expect(s.madeMonths?.cappedMonths).toEqual([1, 6]);
    expect(s.madeMonths?.missingMonths).toEqual([9]);
    expect(s.lastYear).toMatchObject({ year: 2025, posts: 2, views: 970, likes: 97, cappedMonths: [3], missingMonths: [1, 12] });
    expect(s.lastYear?.best?.metrics.likes).toBe(90);
    expect(s.lastYear?.months[2]).toEqual({ month: 3, count: 2 });
    expect(s.forgotten?.map((p) => p.authorHandle)).toEqual(['jane']);
  });

  it('uses only the pile for forgotten saves', () => {
    const s = buildStory({ ...base, pile: [] });
    expect(s.forgotten).toEqual([]);
  });

  it('says last year is unknown when it was not read', () => {
    expect(buildStory({ ...base, ownYears: { 2026: { cappedMonths: [] } } }).lastYear).toBeNull();
    expect(buildStory(base).lastYear).toBeNull();
    const none = buildStory({ ...base, ownPosts: null, ownYears: { 2025: { cappedMonths: [] } } });
    expect(none.lastYear).toBeNull();
    expect(none.madeMonths).toBeUndefined();
    expect(none.timeline).toEqual([]);
  });

  it('totals an empty year without a best post', () => {
    expect(yearTotals([], 2025, [])).toMatchObject({ posts: 0, views: 0, likes: 0, best: null });
  });
});
