import type { Persona } from './types';

/** Numbers the roast may use. Every value is counted by code. */
export type Facts = Record<string, number>;
/** Words the roast may use: persona names, a handle, month names. Numbers inside them are allowed. */
export type Words = Record<string, string>;

export interface RoastFacts {
  facts: Facts;
  words: Words;
}

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export interface RoastInput {
  year: number;
  saves: number; // saves read (pile plus cleared, not let go)
  savesThisYear: number;
  busiestSaveMonth: { month: number; count: number } | null;
  topAuthor: { handle: string; count: number } | null;
  personas: Persona[];
  readingMinutes: number;
  deadLinks: number;
  linksTotal: number;
  cleared: number;
  bookmarksCapped: boolean;
  oldestForgotten: { months: number; authorHandle: string | null } | null;
  own: {
    posts: number;
    views: number;
    likes: number;
    bestLikes: number | null;
    busiestMonth: { month: number; count: number } | null;
    cappedMonths: number;
  } | null; // null when own posts could not be read
  lastYear: { posts: number; views: number; likes: number; cappedMonths: number } | null;
}

/** Months between two dates, rounded down. */
export function monthsBetween(from: Date, to: Date): number {
  let m = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  if (to.getUTCDate() < from.getUTCDate()) m--;
  return Math.max(0, m);
}

/** Facts and words the roast may use. Code counts everything here; the AI only phrases it. */
export function roastFacts(input: RoastInput): RoastFacts {
  const facts: Facts = {
    saves: input.saves,
    saves_this_year: input.savesThisYear,
    reading_hours: Math.round(input.readingMinutes / 60),
    dead_links: input.deadLinks,
    links_total: input.linksTotal,
    cleared: input.cleared,
    bookmarks_capped: input.bookmarksCapped ? 1 : 0,
  };
  const words: Words = { this_year: String(input.year), last_year: String(input.year - 1) };
  if (input.busiestSaveMonth && input.busiestSaveMonth.count > 0) {
    facts.busiest_save_month_saves = input.busiestSaveMonth.count;
    words.busiest_save_month = MONTHS[input.busiestSaveMonth.month - 1];
  }
  if (input.topAuthor) {
    facts.top_author_saves = input.topAuthor.count;
    words.top_author = `@${input.topAuthor.handle}`;
  }
  input.personas.forEach((p, i) => {
    facts[`persona_${i + 1}_saves`] = p.postIds.length;
    words[`persona_${i + 1}`] = p.name;
  });
  if (input.oldestForgotten && input.oldestForgotten.months >= 3) {
    facts.oldest_forgotten_save_months = input.oldestForgotten.months;
    if (input.oldestForgotten.authorHandle) words.oldest_forgotten_save_author = `@${input.oldestForgotten.authorHandle}`;
  }
  if (input.own) {
    const o = input.own;
    facts.own_posts = o.posts;
    facts.own_views = o.views;
    facts.own_likes = o.likes;
    facts.own_posts_is_a_minimum = o.cappedMonths > 0 ? 1 : 0;
    if (o.bestLikes !== null) facts.best_post_likes = o.bestLikes;
    if (o.busiestMonth && o.busiestMonth.count > 0) {
      facts.busiest_post_month_posts = o.busiestMonth.count;
      words.busiest_post_month = MONTHS[o.busiestMonth.month - 1];
    }
    if (o.posts > 0 && input.saves >= o.posts * 2) facts.saves_per_own_post = Math.round(input.saves / o.posts);
    if (input.saves > 0 && o.posts >= input.saves * 2) facts.own_posts_per_save = Math.round(o.posts / input.saves);
  }
  if (input.lastYear) {
    facts.own_posts_last_year = input.lastYear.posts;
    facts.own_views_last_year = input.lastYear.views;
    facts.own_likes_last_year = input.lastYear.likes;
    facts.own_posts_last_year_is_a_minimum = input.lastYear.cappedMonths > 0 ? 1 : 0;
  }
  return { facts, words };
}

const ALWAYS_OK = new Set([2025, 2026, 2027]);

/**
 * Every number written in the line must be one of the facts. Stops the AI inventing stats.
 * Numbers inside the allowed words (a persona called "a 10x founder", a handle like @dollar782) are fine.
 */
export function usesOnlyFacts(line: string, facts: Facts, words: Words = {}): boolean {
  let text = line;
  const known = Object.values(words).sort((a, b) => b.length - a.length);
  for (const w of known) if (w) text = text.split(w).join(' ');
  text = text.replace(/@\w+/g, ' ');
  const allowed = new Set([...Object.values(facts), ...ALWAYS_OK]);
  const found = text.replace(/(?<=\d),(?=\d{3}\b)/g, '').match(/\d+(?:\.\d+)?/g) ?? [];
  return found.every((n) => allowed.has(Number(n)));
}

export const MAX_ROAST_LINE = 120;
const OUTCOME = /\b(still (hunting|chasing|looking for|searching)|no luck|yet to (win|land|ship)|(never|not yet|haven.?t|have not|didn.?t|did not) (won|win|land|ship\w*)|for a (prize|win)|zero wins|no wins?)\b/i;

/** Clean one model line, or null when it breaks a rule. */
export function cleanRoastLine(raw: unknown, facts: Facts, words: Words = {}): string | null {
  if (typeof raw !== 'string') return null;
  let s = raw.replace(/\s+/g, ' ').trim().replace(/^["'“”]+|["'“”]+$/g, '').trim();
  if (!s || s.length > MAX_ROAST_LINE) return null;
  if (/[—–]|\s-\s|--/.test(s)) return null; // dashes as punctuation
  s = s.replace(/([A-Za-z])-([A-Za-z])/g, '$1 $2'); // "self-help" reads as "self help"
  if (/#\w/.test(s)) return null;
  // The AI does not know how things turned out for them, so it may not say they lost or are still trying.
  if (OUTCOME.test(s)) return null;
  if (!usesOnlyFacts(s, facts, words)) return null;
  return withCommas(s);
}

const n = (v: number) => v.toLocaleString('en-US');

/** 596941 reads as 596,941. Years are left alone. */
export function withCommas(line: string): string {
  return line.replace(/\b\d{4,}\b/g, (m, off: number, all: string) => {
    if (ALWAYS_OK.has(Number(m)) || all[off - 1] === '@' || all[off - 1] === '.' || all[off + m.length] === '.' && /\d/.test(all[off + m.length + 1] ?? '')) return m;
    return n(Number(m));
  });
}

/** Real things from the year the AI may talk about: what they saved and what they posted, in their own words. */
export interface RoastMaterial {
  personas: { name: string; saved: string[] }[];
  topAuthor: string | null;
  forgotten: { author: string | null; text: string } | null;
  bestPost: { text: string } | null;
  topPosts: string[];
  lanes: string[];
  busiestPostMonth: string | null;
}

export const NOTE_KEYS = ['become', 'count', 'accounts', 'forgotten', 'made', 'year', 'banger', 'versus', 'lanes'] as const;
export type Notes = Partial<Record<(typeof NOTE_KEYS)[number], string>>;

/** Keep the notes that pass the same checks as roast lines. */
export function cleanNotes(raw: unknown, facts: Facts, words: Words = {}): Notes {
  const o = (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}) as Record<string, unknown>;
  const out: Notes = {};
  for (const k of NOTE_KEYS) {
    const line = cleanRoastLine(o[k], facts, words);
    // The opening line is about who they were becoming; talk of saving there reads as if they collected the thing itself.
    if (line && !(k === 'become' && /\bsav(e|ed|es|ing)\b|bookmark/i.test(line))) out[k] = line;
  }
  return out;
}

/** Punchy lines written by code, used when the AI fails or too few AI lines survive. Each one is a contrast. */
export function fallbackRoast({ facts: f, words: w }: RoastFacts): string[] {
  const lines: string[] = [];
  const posts = f.own_posts;
  if (posts !== undefined) {
    if (posts === 0) lines.push(`${n(f.saves)} saves. 0 posts. A lurker with a filing system.`);
    else if (f.saves_per_own_post) lines.push(`You saved ${f.saves_per_own_post} posts for every one you wrote. Audience member of the year.`);
    else if (f.own_posts_per_save) lines.push(`${n(posts)} posts out, ${n(f.saves)} saves in. You talk more than you listen.`);
  }
  if (w.persona_1 && f.persona_1_saves) {
    lines.push(`${f.persona_1_saves} saves say you want to be ${w.persona_1}. The saves are doing all the work.`);
  }
  if (f.reading_hours > 0) {
    lines.push(
      f.cleared > 0
        ? `${n(f.reading_hours)} hours of reading saved, ${n(f.cleared)} cleared. The pile is winning.`
        : `${n(f.reading_hours)} hours of reading saved. 0 cleared. Bold of you.`,
    );
  }
  if (f.oldest_forgotten_save_months) {
    lines.push(`One save has waited ${f.oldest_forgotten_save_months} months for you. It stopped expecting a reply.`);
  }
  if (w.top_author && f.top_author_saves >= 3) {
    lines.push(`${f.top_author_saves} saves from ${w.top_author}. At this point just turn on notifications.`);
  }
  if (f.own_posts_last_year !== undefined && posts !== undefined && f.own_posts_last_year_is_a_minimum === 0 && f.own_posts_is_a_minimum === 0) {
    if (f.own_posts_last_year > posts) lines.push(`${n(f.own_posts_last_year)} posts in ${w.last_year}, ${n(posts)} in ${w.this_year}. The sequel was shorter.`);
    else if (posts > f.own_posts_last_year) lines.push(`${n(posts)} posts in ${w.this_year}, up from ${n(f.own_posts_last_year)}. Someone found the post button.`);
  }
  if (f.dead_links > 0) lines.push(`${n(f.dead_links)} of your saved links died waiting for you to click.`);
  if (w.busiest_save_month && f.busiest_save_month_saves >= 3) {
    lines.push(`${w.busiest_save_month}: ${n(f.busiest_save_month_saves)} saves. Whatever happened that month, you saved it for later.`);
  }
  if (lines.length < 3) lines.push(`${n(f.saves)} saves, ${n(f.cleared)} cleared. Someday is doing a lot of work.`);
  return lines.filter((l) => usesOnlyFacts(l, f, w) && l.length <= MAX_ROAST_LINE).slice(0, 6);
}

/** AI lines first, topped up with code lines when fewer than `min` survived. No repeats. */
export function mergeRoast(ai: string[] | null, fallback: string[], min = 3, max = 6): string[] {
  const out = [...(ai ?? [])];
  for (const l of fallback) {
    if (out.length >= min) break;
    if (!out.includes(l)) out.push(l);
  }
  return out.slice(0, max);
}
