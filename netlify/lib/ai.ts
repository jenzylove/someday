import Anthropic from '@anthropic-ai/sdk';
import { parseBio, parseJson, parseLanes, parsePersonas, parseRoast, parseSummary, parseTheme, type ThemeId } from '../../src/core/ai-parse';
import type { Facts, RoastFacts, Words } from '../../src/core/roast';
import type { Lane, Persona, Post } from '../../src/core/types';
import { aiModel, env } from './env';
import { guard, record } from './spend';

// Netlify AI Gateway injects ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL inside functions, so no key lives here.
let client: Anthropic | null = null;
function anthropic(): Anthropic {
  if (!client) client = new Anthropic();
  return client;
}

const RULES =
  'You only read and write words. Never invent numbers, names, dates or facts that are not in the input. ' +
  'Reply with JSON only, no prose before or after it. Plain words, no hyphens or dashes as punctuation.';

function estimateUsd(inputChars: number, maxTokens: number): number {
  const p = env.prices;
  return (inputChars / 3.5 / 1e6) * p.aiInPerMTok + (maxTokens / 1e6) * p.aiOutPerMTok;
}

// The model thinks before it answers (adaptive thinking is on by default on current models), and
// thinking tokens count against max_tokens. With a small cap the answer was cut off before any JSON
// came out, so every call gets this much room on top of what its answer needs.
const THINKING_ROOM = 4000;

/** One JSON call through AI Gateway, retried once. Returns null when the model gives nothing usable. */
async function callJson<T>(task: string, input: unknown, maxTokens: number, parse: (raw: unknown) => T | null): Promise<T | null> {
  const content = `${task}\n\nInput:\n${JSON.stringify(input)}`;
  const cap = maxTokens + THINKING_ROOM;
  for (let attempt = 0; attempt < 2; attempt++) {
    await guard(estimateUsd(content.length, cap));
    try {
      const res = await anthropic().messages.create({
        model: aiModel(),
        max_tokens: cap,
        output_config: { effort: 'low' },
        system: RULES,
        messages: [{ role: 'user', content }],
      });
      const p = env.prices;
      await record('ai', (res.usage.input_tokens / 1e6) * p.aiInPerMTok + (res.usage.output_tokens / 1e6) * p.aiOutPerMTok);
      if (res.stop_reason === 'refusal') {
        console.error('ai refusal', task.slice(0, 60));
        return null;
      }
      const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
      const parsed = parse(parseJson(text));
      if (parsed !== null) return parsed;
      console.error('ai unusable', { task: task.slice(0, 60), stop: res.stop_reason, out: res.usage.output_tokens, text: text.slice(0, 300) });
    } catch (err) {
      console.error('ai', err);
    }
  }
  return null;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** Up to 5 candidate personas; code keeps only the ones the pile proves. */
export function findPersonas(saves: Post[]): Promise<Persona[] | null> {
  const input = saves.map((p) => ({ id: p.id, author: p.authorHandle, text: clip(p.text, 400) }));
  return callJson(
    'These are posts one person bookmarked on X this year. Find up to 5 people they were trying to become. ' +
      'Each persona: name as "a" or "an" plus who (for example "an AI founder", "a home cook"), one emoji, and postIds: ' +
      'the ids of at least 3 saves that show it. Use each post id at most once. Be specific and a little playful, never cruel. ' +
      'Return {"personas":[{"name":"","emoji":"","postIds":[""]}]}',
    input,
    3000,
    (raw) => {
      const p = parsePersonas(raw);
      return p.length ? p : null;
    },
  );
}

/** Up to 4 lanes from the user's own posts, each backed by real post ids. */
export function findLanes(own: Post[]): Promise<Lane[] | null> {
  const input = own.map((p) => ({ id: p.id, text: clip(p.text, 300) }));
  return callJson(
    'These are posts one person wrote on X this year. Group them into up to 4 lanes: what they post about. ' +
      'A lane name is 1 to 3 words. Each lane lists postIds of at least 2 posts, each id used once. ' +
      'Return {"lanes":[{"name":"","postIds":[""]}]}',
    input,
    2000,
    (raw) => {
      const l = parseLanes(raw, own);
      return l.length ? l : null;
    },
  );
}

const ROAST_TASK = `You are the funniest friend at the party, roasting this person's year on X out loud. Think the best Spotify Wrapped lines and the roast tweets people screenshot.

Write 6 one liners. Each one:
1. Is built on a contrast between two facts: what they saved vs what they made, hoarding vs reading, who they study vs what they post, last year vs this year, a big number vs a tiny one.
2. Is under 100 characters, specific to these facts, and lands like a punchline. No setup, no explaining the joke.
3. Uses only numbers from "facts", written exactly as given (commas allowed, no rounding, no "k", no percentages, no math of your own). It may name things from "words".
4. Never mentions looks, identity, money, health or anything outside these facts. Teasing, never cruel. Never claims what they read, opened or when they saved something.
5. Plain words. No hyphens or dashes as punctuation, no hashtags, no emoji.

How to read the facts: own_posts is posts they wrote this year, own_posts_last_year the same for last year (missing means we could not read it). A fact ending in _is_a_minimum set to 1 means the real number is higher, so say "at least" or avoid the exact number. bookmarks_capped 1 means they have even more saves than we read. saves_per_own_post 9 means 9 saves for every post they wrote. oldest_forgotten_save_months is how old the oldest post still sitting in their pile is.

EXAMPLES. These are written against made up facts, not this person. Copy the shape and the contrast, never the numbers or names:
(example facts: saves 412, own_posts 9, persona_1 "a productivity guru", persona_1_saves 61, cleared 0, top_author "@naval", top_author_saves 23, oldest_forgotten_save_months 11, reading_hours 38, own_posts_last_year 140)
"412 saves, 9 posts. You are not a creator, you are an archive."
"61 saves on becoming a productivity guru. 0 cleared. Very on brand."
"23 saves from @naval and not one of your posts sounds like him."
"One save has been waiting 11 months. It has given up on you."
"38 hours of reading saved, like a gym membership for your eyes."
"140 posts last year, 9 this year. The comeback is still in drafts."

Return {"lines":["", "", "", "", "", ""]}`;

/** Up to six roast lines that may only use the numbers code counted. Bad lines are dropped one by one. */
export function writeRoast(rf: RoastFacts): Promise<string[] | null> {
  return callJson(ROAST_TASK, { facts: rf.facts, words: rf.words }, 900, (raw) => {
    const l = parseRoast(raw, rf.facts, rf.words);
    return l.length >= 2 ? l : null;
  });
}

/** Two plain lines saying what a saved post is about. */
export function summarise(post: Post): Promise<string | null> {
  return callJson(
    'Say what this saved X post is about in two short plain lines, under 200 characters in total. ' +
      'Describe, do not judge. Return {"summary":""}',
    { author: post.authorHandle, text: clip(post.text, 1500), links: post.links.slice(0, 2) },
    300,
    parseSummary,
  );
}

export interface BioInput {
  name: string | null;
  xBio: string | null;
  personas: string[];
  lanes: string[];
  topPosts: { text: string; views: number | null; likes: number; reposts: number }[];
}

/** Every number in the bio input, so the bio may only use those. Words from the input are allowed too. */
function bioFacts(input: BioInput): { facts: Facts; words: Words } {
  const facts: Facts = {};
  const nums = [input.xBio ?? '', ...input.topPosts.map((p) => p.text)].join(' ').replace(/(?<=\d),(?=\d{3}\b)/g, '').match(/\d+(?:\.\d+)?/g) ?? [];
  nums.forEach((n, i) => (facts[`n${i}`] = Number(n)));
  input.topPosts.forEach((p, i) => {
    if (p.views !== null) facts[`views_${i}`] = p.views;
    facts[`likes_${i}`] = p.likes;
    facts[`reposts_${i}`] = p.reposts;
  });
  const words: Words = {};
  [...input.personas, ...input.lanes, input.name ?? ''].forEach((w, i) => (words[`w${i}`] = w));
  return { facts, words };
}

/** A bio and a two sentence intro for the portfolio page, built from what the user actually posted. The user can edit both. */
export function writeBio(input: BioInput): Promise<{ bio: string; intro: string } | null> {
  const { facts, words } = bioFacts(input);
  return callJson(
    'Write a creator portfolio bio (under 160 characters) and an intro (exactly 2 sentences), first person, for this X user. ' +
      'Read their top posts first: name concrete things from them, the products, projects, wins, places or numbers they actually posted about. ' +
      'The bio says what they make or do in specific words; the intro says what they posted about this year and where they are heading (personas). ' +
      'Every fact and number must appear in the input; never invent achievements, employers or numbers. ' +
      'Banned: passionate, enthusiast, lover of, journey, innovative, driven, guru, thought leader, hashtags, emoji, hyphens or dashes as punctuation. ' +
      'Sound like a person, not a LinkedIn headline. Return {"bio":"","intro":""}',
    input,
    700,
    (raw) => parseBio(raw, facts, words),
  );
}

/** Pick one of the hand designed themes. Falls back to "signal". */
export async function pickTheme(lanes: string[], personas: string[]): Promise<ThemeId> {
  const theme = await callJson(
    'Pick the portfolio theme that fits this person. bold: founders and builders. editorial: writers and thinkers. ' +
      'kinetic: athletes, gamers, fitness. warm: cooks, makers, crafts. signal: anything else. Return {"theme":""}',
    { lanes, personas },
    100,
    (raw) => parseTheme(raw),
  );
  return theme ?? 'signal';
}
