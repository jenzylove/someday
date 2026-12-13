import type { Lane, Persona, Post } from './types';
import { cleanRoastLine, usesOnlyFacts, type Facts, type Words } from './roast';

/** Pull the first JSON object or array out of a model reply, or null. */
export function parseJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.search(/[[{]/);
  if (start < 0) return null;
  const open = body[start];
  const close = open === '{' ? '}' : ']';
  const end = body.lastIndexOf(close);
  if (end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

function arr(v: unknown, key: string): unknown[] {
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object' && Array.isArray((v as Record<string, unknown>)[key])) {
    return (v as Record<string, unknown[]>)[key];
  }
  return [];
}

function ids(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean) : [];
}

function short(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\s+/g, ' ').trim();
  return s.length > 0 && s.length <= max ? s : null;
}

/** Candidate personas from the model. validatePersonas then keeps only what the pile proves. */
export function parsePersonas(raw: unknown): Persona[] {
  const out: Persona[] = [];
  for (const item of arr(raw, 'personas')) {
    const o = (item ?? {}) as Record<string, unknown>;
    const name = short(o.name, 60);
    if (!name || !goodPersonaName(name)) continue;
    out.push({ name, emoji: short(o.emoji, 8) ?? '✦', postIds: ids(o.postIds ?? o.post_ids) });
  }
  return out;
}

export const MIN_POSTS_PER_LANE = 2;

/** Lanes the user's own posts actually support: real ids only, no post in two lanes. */
export function parseLanes(raw: unknown, posts: Post[], max = 4): Lane[] {
  const known = new Set(posts.map((p) => p.id));
  const used = new Set<string>();
  const out: Lane[] = [];
  for (const item of arr(raw, 'lanes')) {
    const o = (item ?? {}) as Record<string, unknown>;
    const name = short(o.name, 40);
    if (!name) continue;
    const keep = [...new Set(ids(o.postIds ?? o.post_ids))].filter((id) => known.has(id) && !used.has(id));
    if (keep.length < MIN_POSTS_PER_LANE) continue;
    keep.forEach((id) => used.add(id));
    out.push({ name, postIds: keep });
    if (out.length === max) break;
  }
  return out.sort((a, b) => b.postIds.length - a.postIds.length);
}

/** Roast lines that only use the given numbers, short enough for a card. Bad lines are dropped one by one. */
export function parseRoast(raw: unknown, facts: Facts, words: Words = {}, max = 6): string[] {
  const out: string[] = [];
  for (const l of arr(raw, 'lines')) {
    const line = cleanRoastLine(l, facts, words);
    if (line && !out.includes(line)) out.push(line);
  }
  return out.slice(0, max);
}

export function parseSummary(raw: unknown): string | null {
  const o = raw as Record<string, unknown> | null;
  return short(o?.summary ?? raw, 220);
}

/** Words that make a bio sound like every other bio. */
export const BIO_CLICHES = /\b(passionate|enthusiast|lover of|journey|innovative|cutting.edge|dedicated to|driven|guru|ninja|thought leader|leveraging|synerg\w*|explorer of|on a mission|making waves)\b/i;

/**
 * A bio and intro. With facts given, every number must come from them and clichés and dashes are refused,
 * so the words stay specific and true.
 */
export function parseBio(raw: unknown, facts?: Facts, words: Words = {}): { bio: string; intro: string } | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const bio = short(o.bio, 160);
  const intro = short(o.intro, 400);
  if (!bio || !intro) return null;
  if (facts) {
    for (const t of [bio, intro]) {
      if (BIO_CLICHES.test(t) || /[—–]|\s-\s/.test(t) || !usesOnlyFacts(t, facts, words)) return null;
    }
  }
  return { bio, intro };
}

export const THEMES = ['bold', 'editorial', 'kinetic', 'warm', 'signal'] as const;
export type ThemeId = (typeof THEMES)[number];

export function parseTheme(raw: unknown): ThemeId {
  const o = raw as Record<string, unknown> | null;
  const t = String(o?.theme ?? raw ?? '').toLowerCase().trim();
  return (THEMES as readonly string[]).includes(t) ? (t as ThemeId) : 'signal';
}

/** A persona is who someone wants to be, not what they save: no tools, no hoarding words, short. */
export function goodPersonaName(name: string): boolean {
  if (name.split(/\s+/).length > 5) return false;
  return !/\b(collect\w*|sav(e|es|ing|er)|tips?|shortcuts?|threads?|hunter|enjoyer|power user|enthusiast|claude|chatgpt|gpt|openai|notion|grok|gemini)\b/i.test(name);
}
