import { describe, expect, it } from 'vitest';
import { cleanRoastLine, fallbackRoast, mergeRoast, monthsBetween, roastFacts, usesOnlyFacts, type RoastInput } from './roast';
import { parseJson, parseRoast } from './ai-parse';

const personas = [
  { name: 'an AI founder', emoji: '🤖', postIds: ['1', '2', '3', '4'] },
  { name: 'a 10x engineer', emoji: '⚙️', postIds: ['5', '6', '7'] },
];
const input: RoastInput = {
  year: 2026,
  saves: 98,
  savesThisYear: 71,
  busiestSaveMonth: { month: 11, count: 22 },
  topAuthor: { handle: 'levelsio', count: 9 },
  personas,
  readingMinutes: 300,
  deadLinks: 4,
  linksTotal: 40,
  cleared: 0,
  bookmarksCapped: false,
  oldestForgotten: { months: 7, authorHandle: 'naval' },
  own: { posts: 412, views: 1203344, likes: 20511, bestLikes: 709, busiestMonth: { month: 11, count: 90 }, cappedMonths: 0 },
  lastYear: { posts: 260, views: 500100, likes: 9100, cappedMonths: 0 },
};
const rf = roastFacts(input);

describe('roast facts', () => {
  it('counts every fact in code and names the words the line may use', () => {
    expect(rf.facts).toMatchObject({
      saves: 98, saves_this_year: 71, reading_hours: 5, dead_links: 4, links_total: 40, cleared: 0,
      busiest_save_month_saves: 22, top_author_saves: 9, persona_1_saves: 4, persona_2_saves: 3,
      oldest_forgotten_save_months: 7, own_posts: 412, own_views: 1203344, best_post_likes: 709,
      busiest_post_month_posts: 90, own_posts_last_year: 260, own_posts_per_save: 4, own_posts_is_a_minimum: 0,
    });
    expect(rf.facts.saves_per_own_post).toBeUndefined();
    expect(rf.words).toMatchObject({
      busiest_save_month: 'November', top_author: '@levelsio', persona_1: 'an AI founder', persona_2: 'a 10x engineer',
      oldest_forgotten_save_author: '@naval', busiest_post_month: 'November', this_year: '2026', last_year: '2025',
    });
  });

  it('leaves own post facts out when own posts were not read', () => {
    const f = roastFacts({ ...input, own: null, lastYear: null }).facts;
    expect(f.own_posts).toBeUndefined();
    expect(f.own_posts_last_year).toBeUndefined();
  });

  it('counts whole months', () => {
    expect(monthsBetween(new Date('2026-05-20T00:00:00Z'), new Date('2026-12-13T00:00:00Z'))).toBe(6);
    expect(monthsBetween(new Date('2026-05-10T00:00:00Z'), new Date('2026-12-13T00:00:00Z'))).toBe(7);
  });
});

describe('number check', () => {
  it('accepts known numbers, years, and numbers inside allowed words or handles', () => {
    expect(usesOnlyFacts('98 saves, 0 cleared. Classic 2026.', rf.facts, rf.words)).toBe(true);
    expect(usesOnlyFacts('412 posts in 2026, 260 in 2025.', rf.facts, rf.words)).toBe(true);
    expect(usesOnlyFacts('1,203,344 views and still saving a 10x engineer', rf.facts, rf.words)).toBe(true);
    expect(usesOnlyFacts('@dollar782 saved it again', rf.facts, rf.words)).toBe(true);
  });

  it('rejects invented or reshaped numbers', () => {
    expect(usesOnlyFacts('You saved 300 recipes', rf.facts, rf.words)).toBe(false);
    expect(usesOnlyFacts('1.2 million views', rf.facts, rf.words)).toBe(false);
    expect(usesOnlyFacts('a 10x engineer', rf.facts)).toBe(false);
  });
});

describe('cleaning model lines', () => {
  it('drops dashes, hashtags, long lines and invented numbers, one line at a time', () => {
    const lines = parseRoast(
      {
        lines: [
          '98 saves, 412 posts. You talk more than you listen.',
          '22 saves in November — was the wifi free?',
          'Saved 9 posts from @levelsio #goals',
          'You saved 300 threads and read none.',
          `${'very '.repeat(30)}long`,
          '"9 saves from @levelsio. Just turn on notifications."',
          '98 saves, 412 posts. You talk more than you listen.',
          'A self-made archive of 98 saves.',
        ],
      },
      rf.facts,
      rf.words,
    );
    expect(lines).toEqual([
      '98 saves, 412 posts. You talk more than you listen.',
      '9 saves from @levelsio. Just turn on notifications.',
      'A self made archive of 98 saves.',
    ]);
  });

  it('survives a realistic model reply with a fence and prose around it', () => {
    const reply =
      'Here you go:\n```json\n{"lines":["412 posts out and 98 saves in. Main character energy.",' +
      '"4 saves say an AI founder. 0 cleared. The startup is in your bookmarks.",' +
      '"You saved roughly 100 posts.","7 months later, @naval is still waiting in the pile.",' +
      '"November: 22 saves, 90 posts. Busy month for your thumbs.","1,203,344 views in 2026, 500,100 in 2025."]}\n```';
    const lines = parseRoast(parseJson(reply), rf.facts, rf.words);
    expect(lines).toHaveLength(5);
    expect(lines).not.toContain('You saved roughly 100 posts.');
  });

  it('reads a fenced reply or a bare array', () => {
    expect(parseRoast(['0 cleared. Respect.'], rf.facts, rf.words)).toEqual(['0 cleared. Respect.']);
    expect(cleanRoastLine(42, rf.facts)).toBeNull();
  });
});

describe('code fallback', () => {
  it('writes contrast lines that pass its own checks', () => {
    const lines = fallbackRoast(rf);
    expect(lines.length).toBeGreaterThanOrEqual(5);
    lines.forEach((l) => {
      expect(cleanRoastLine(l, rf.facts, rf.words)).toBe(l);
    });
    expect(lines.join(' ')).toContain('up from 260');
  });

  it('still says something for a tiny pile with no own posts', () => {
    const tiny = roastFacts({ ...input, saves: 3, savesThisYear: 1, busiestSaveMonth: null, topAuthor: null, personas: [], readingMinutes: 0, deadLinks: 0, linksTotal: 0, oldestForgotten: null, own: null, lastYear: null });
    const lines = fallbackRoast(tiny);
    expect(lines.length).toBeGreaterThanOrEqual(1);
    lines.forEach((l) => expect(usesOnlyFacts(l, tiny.facts, tiny.words)).toBe(true));
  });

  it('tops up a thin AI set without repeats', () => {
    expect(mergeRoast(['a'], ['b', 'c', 'd'])).toEqual(['a', 'b', 'c']);
    expect(mergeRoast(null, ['b', 'c'])).toEqual(['b', 'c']);
    expect(mergeRoast(['1', '2', '3', '4', '5', '6', '7'], ['b'])).toHaveLength(6);
  });
});

describe('bio check', async () => {
  const { parseBio } = await import('./ai-parse');
  const facts = { n0: 412, likes_0: 709 };
  it('keeps specific bios and refuses clichés, dashes and invented numbers', () => {
    expect(parseBio({ bio: 'I build Keel and post what 709 people liked.', intro: 'I shipped Keel. Next is Someday.' }, facts)).not.toBeNull();
    expect(parseBio({ bio: 'Passionate builder.', intro: 'Hi. Bye.' }, facts)).toBeNull();
    expect(parseBio({ bio: 'I build things — fast.', intro: 'Hi. Bye.' }, facts)).toBeNull();
    expect(parseBio({ bio: 'I grew to 10,000 followers.', intro: 'Hi. Bye.' }, facts)).toBeNull();
    expect(parseBio({ bio: 'Plain.', intro: 'Hi. Bye.' })).toEqual({ bio: 'Plain.', intro: 'Hi. Bye.' });
  });
});

import { cleanNotes, withCommas } from './roast';
describe('notes and number formatting', () => {
  it('writes big numbers with commas and leaves years alone', () => {
    expect(withCommas('447 posts and 596941 views in 2026')).toBe('447 posts and 596,941 views in 2026');
  });
  it('keeps notes that only use counted numbers and drops the rest', () => {
    const n = cleanNotes({ count: '98 saves, mostly hackathons.', banger: 'Your post hit 999 likes.', made: 'You went from saving to shipping.' }, { saves: 98 });
    expect(n).toEqual({ count: '98 saves, mostly hackathons.', made: 'You went from saving to shipping.' });
  });
});

import { goodPersonaName } from './ai-parse';
describe('no made up outcomes or content labels', () => {
  it('drops lines that claim how things turned out', () => {
    expect(cleanRoastLine('Hackathons all year. Ambitious, and still hunting for a prize.', {})).toBeNull();
    expect(cleanRoastLine('Hackathons all year. You kept showing up.', {})).not.toBeNull();
  });
  it('keeps identities and drops content labels', () => {
    expect(goodPersonaName('The Weekend Founder')).toBe(true);
    expect(goodPersonaName('a Claude power user collecting shortcuts')).toBe(false);
    expect(goodPersonaName('a hackathon hunter')).toBe(false);
  });
});

describe('opening note', () => {
  it('drops an opening note that talks about saving', () => {
    expect(cleanNotes({ become: 'You spent the year saving hackathon prizes and AI films.' }, {})).toEqual({});
    expect(cleanNotes({ become: 'A builder by day and a filmmaker by night.' }, {})).toEqual({ become: 'A builder by day and a filmmaker by night.' });
  });
});
