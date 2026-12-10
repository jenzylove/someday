import { describe, expect, it } from 'vitest';
import { parseBio, parseJson, parseLanes, parsePersonas, parseRoast, parseSummary, parseTheme } from './ai-parse';
import type { Post } from './types';

const post = (id: string): Post => ({
  id, text: 't', createdAt: '2026-01-01T00:00:00Z', authorId: 'a', authorHandle: 'a', links: [],
  metrics: { likes: 0, reposts: 0, replies: 0, quotes: 0, views: null },
});

describe('model reply parsing', () => {
  it('pulls JSON out of fenced or chatty replies', () => {
    expect(parseJson('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJson('here: [1,2] done')).toEqual([1, 2]);
    expect(parseJson('nothing here')).toBeNull();
    expect(parseJson('{broken')).toBeNull();
  });

  it('reads personas in either key style and drops nameless ones', () => {
    const p = parsePersonas({ personas: [{ name: 'a runner', emoji: '🏃', post_ids: [1, 2, 3] }, { emoji: 'x' }] });
    expect(p).toEqual([{ name: 'a runner', emoji: '🏃', postIds: ['1', '2', '3'] }]);
  });

  it('keeps lanes backed by at least 2 real posts, no post in two lanes', () => {
    const posts = ['1', '2', '3', '4'].map(post);
    const lanes = parseLanes({ lanes: [
      { name: 'Shipping', postIds: ['1', '2', '9'] },
      { name: 'Takes', postIds: ['2', '3'] },
      { name: 'Life', postIds: ['3', '4'] },
    ] }, posts);
    expect(lanes).toEqual([{ name: 'Shipping', postIds: ['1', '2'] }, { name: 'Life', postIds: ['3', '4'] }]);
  });

  it('drops roast lines with invented numbers', () => {
    expect(parseRoast({ lines: ['5 saves', '99 saves', 'nice'] }, { saves: 5 })).toEqual(['5 saves', 'nice']);
  });

  it('limits summary, bio and theme', () => {
    expect(parseSummary({ summary: 'Two lines.' })).toBe('Two lines.');
    expect(parseSummary({ summary: 'x'.repeat(300) })).toBeNull();
    expect(parseBio({ bio: 'Builder.', intro: 'I make things.' })).toEqual({ bio: 'Builder.', intro: 'I make things.' });
    expect(parseBio({ bio: 'only bio' })).toBeNull();
    expect(parseTheme({ theme: 'Editorial' })).toBe('editorial');
    expect(parseTheme({ theme: 'neon' })).toBe('signal');
  });
});
