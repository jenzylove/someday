import Anthropic from '@anthropic-ai/sdk';
import { parseBio, parseJson, parseLanes, parsePersonas, parseRoast, parseSummary, parseTheme, type ThemeId } from '../../src/core/ai-parse';
import type { Facts } from '../../src/core/roast';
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

/** One JSON call through AI Gateway, retried once. Returns null when the model gives nothing usable. */
async function callJson<T>(task: string, input: unknown, maxTokens: number, parse: (raw: unknown) => T | null): Promise<T | null> {
  const content = `${task}\n\nInput:\n${JSON.stringify(input)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    await guard(estimateUsd(content.length, maxTokens));
    try {
      const res = await anthropic().messages.create({
        model: aiModel(),
        max_tokens: maxTokens,
        output_config: { effort: 'low' },
        system: RULES,
        messages: [{ role: 'user', content }],
      });
      const p = env.prices;
      await record('ai', (res.usage.input_tokens / 1e6) * p.aiInPerMTok + (res.usage.output_tokens / 1e6) * p.aiOutPerMTok);
      if (res.stop_reason === 'refusal') return null;
      const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
      const parsed = parse(parseJson(text));
      if (parsed !== null) return parsed;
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

/** Three funny lines that may only use the numbers code counted. */
export function writeRoast(facts: Facts, personas: Persona[]): Promise<string[] | null> {
  return callJson(
    'Write 3 short, funny, kind roast lines about this person\'s X bookmarks, each under 110 characters. ' +
      'You may only use numbers that appear in facts. Do not claim what they read or opened. ' +
      'Return {"lines":["","",""]}',
    { facts, personas: personas.map((p) => ({ name: p.name, saves: p.postIds.length })) },
    600,
    (raw) => {
      const l = parseRoast(raw, facts);
      return l.length ? l : null;
    },
  );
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

/** A bio and a two sentence intro for the portfolio page. The user can edit both. */
export function writeBio(input: {
  name: string | null;
  xBio: string | null;
  personas: string[];
  lanes: string[];
  topPosts: string[];
}): Promise<{ bio: string; intro: string } | null> {
  return callJson(
    'Write a creator portfolio bio under 160 characters and a 2 sentence intro, first person, for this X user. ' +
      'Base it only on their lanes, their best posts and where they are heading (personas). No hashtags, no emoji, no invented achievements. ' +
      'Return {"bio":"","intro":""}',
    input,
    500,
    parseBio,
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
