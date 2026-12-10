import { describe, expect, it } from 'vitest';
import page from './fixtures/x-bookmarks.json';
import { cleanText, fromXPage, isOutsideLink } from './x';

describe('X mapping', () => {
  const posts = fromXPage(page);

  it('maps text, author and metrics from a bookmarks page', () => {
    expect(posts).toHaveLength(2);
    expect(posts[0]).toMatchObject({
      id: '1001',
      text: 'How I priced my first SaaS & why I was wrong',
      authorHandle: 'founderjane',
      authorName: 'Jane',
      metrics: { likes: 300, reposts: 12, replies: 4, quotes: 2, views: 51000 },
    });
  });

  it('keeps only outside links and prefers the unwound url', () => {
    expect(posts[0].links).toEqual(['https://blog.example.com/pricing']);
  });

  it('uses the long note text and leaves missing views as null', () => {
    expect(posts[1].text).toBe('The long version of a thread opener that X stores as a note');
    expect(posts[1].metrics.views).toBeNull();
  });

  it('tells outside links from X links', () => {
    expect(isOutsideLink('https://twitter.com/a')).toBe(false);
    expect(isOutsideLink('https://github.com/a')).toBe(true);
    expect(isOutsideLink('not a url')).toBe(false);
  });

  it('strips the trailing media link', () => {
    expect(cleanText('hello https://t.co/abc123')).toBe('hello');
  });
});
