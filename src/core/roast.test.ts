import { describe, expect, it } from 'vitest';
import { fallbackRoast, roastFacts, usesOnlyFacts } from './roast';

const personas = [{ name: 'an AI founder', emoji: '🤖', postIds: ['1', '2', '3', '4'] }];
const facts = roastFacts({
  saves: 180,
  personas,
  readingMinutes: 1500,
  deadLinks: 7,
  topAuthor: { handle: 'paulg', count: 12 },
  ownPosts: 40,
  cleared: 0,
});

describe('roast facts', () => {
  it('builds facts from counted values only', () => {
    expect(facts).toMatchObject({ saves: 180, reading_hours: 25, dead_links: 7, own_posts: 40, cleared: 0, persona_1_saves: 4, saves_from_paulg: 12 });
  });

  it('accepts lines that only use known numbers', () => {
    expect(usesOnlyFacts('180 saves, 0 cleared. Classic 2026.', facts)).toBe(true);
    expect(usesOnlyFacts('No numbers at all', facts)).toBe(true);
  });

  it('rejects lines with invented numbers', () => {
    expect(usesOnlyFacts('You saved 300 recipes', facts)).toBe(false);
    expect(usesOnlyFacts('1,800 hours of reading', facts)).toBe(false);
  });

  it('writes fallback lines that pass its own check', () => {
    const lines = fallbackRoast(facts, personas);
    expect(lines.length).toBe(3);
    lines.forEach((l) => expect(usesOnlyFacts(l, facts)).toBe(true));
  });
});
