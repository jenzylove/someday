import Anthropic from '@anthropic-ai/sdk';
import { parseBio, parseJson, parseLanes, parsePersonas, parseRoast, parseSummary, parseTheme, type ThemeId } from '../../src/core/ai-parse';
import { cleanNotes, type Facts, type Notes, type RoastFacts, type RoastMaterial, type Words } from '../../src/core/roast';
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
    'These are posts one person bookmarked on X this year. Find up to 5 people they were trying to become: ' +
      'the identity they were reaching for, the way a friend would sum them up with a grin. ' +
      'Name: "The" plus 1 to 3 words, a title someone would happily put in their bio or screenshot, for example "The Weekend Founder", "The Indie Filmmaker", "The Builder Who Ships", "The Sourdough Optimist", "The 5am Philosopher". ' +
      'It is WHO they want to be, never WHAT the saves are about: no "collecting", "saving", "tips", "shortcuts", "threads", no product or brand names (not "Claude", "ChatGPT", "Notion"), no "hunter", "enjoyer", "power user", "enthusiast". ' +
      'Flattering with a wink, never a put down. One emoji each, and postIds: the ids of at least 3 saves that show it. Use each post id at most once. ' +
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

const ROAST_TASK = `You are the funniest friend at the party, and you actually followed this person all year. You are narrating their year on X back to them, Spotify Wrapped style, in lines people screenshot.

You get "facts" (numbers code counted), "words" (names you may use) and "material": the real posts they saved and wrote, in their own words. Read the material first. The whole point is that they feel KNOWN: name the actual things from their year (the project they kept posting about, the kind of post they kept saving, the account they could not stop saving, the post that blew up and what it was about). A line that could be said about anyone is a failed line.

Write two things.

A) "lines": 6 roast one liners for the verdict slide. Each one is a contrast between two real things (what they saved vs what they made, who they study vs what they post, this year vs last year, the dream vs the receipts) and names something concrete from the material.

B) "notes": one line per slide, shown right after that slide's number, in second person, so the story alternates: number, then you showing you know them.
  become: speak to the person they were becoming (the personas), like a friend who noticed. Name the identities and what that person does, never the act of saving or bookmarking. Example shape: "A builder by day and a filmmaker by night. 2026 was busy." Warm with a wink.
  count: a reaction to how many posts they saved, tied to what most of those saves are about.
  accounts: about top_author and why they keep saving them.
  forgotten: about the oldest save still waiting, naming what it was about.
  made: the turn from saving to making, naming what they actually posted about.
  year: about their busiest posting month and what they were posting then.
  banger: about their biggest post, naming what it was about.
  versus: this year against last year.
  lanes: about what they post about, in one line.
Leave a note out (empty string) if the facts for it are missing.

Rules for every line:
1. Under 110 characters. Lands like a punchline. No setup, no explaining the joke.
2. Numbers only from "facts", written exactly as given (no rounding, no "k", no percentages, no math). Most lines need no number at all; name things instead.
3. Topics, project names and accounts may come from "material" and "words". Never invent events, wins or names that are not in the material.
4. Never mentions looks, identity, money, health. Teasing, never cruel. Never claims what they read, opened or when they saved something. Never claim how anything turned out for them (won, lost, still waiting, no luck, still hunting, failed, not yet) unless their own posts in material say it; you do not know their results.
5. Plain words. No hyphens or dashes as punctuation, no hashtags, no emoji.
6. When you mention saves, say "posts about X" or "saves on X", never "saving X" or "you saved X" with a topic: "saving hackathon prizes" reads as if they collected prizes. Only the posts were saved, never the thing itself.

How to read the facts: own_posts is posts they wrote this year, own_posts_last_year the same for last year. A fact ending in _is_a_minimum set to 1 means the real number is higher, so say "at least" or avoid it. saves_per_own_post 9 means 9 saves for every post they wrote. oldest_forgotten_save_months is how old the oldest post still in their pile is.

SHAPE EXAMPLES, written for a made up person (saves 412, own_posts 9, persona "a productivity guru", top_author "@naval", best post about quitting their job to bake bread). Copy the shape and the specificity, never the content:
"412 saves on morning routines. Your mornings stayed exactly the same."
"You saved @naval 23 times and then posted about sourdough. Respect."
"Your biggest post this year was quitting your job for bread. Nobody saw that coming, least of all LinkedIn."
"The productivity guru era produced 9 posts. Efficient, technically."

Return {"lines":["","","","","",""],"notes":{"become":"","count":"","accounts":"","forgotten":"","made":"","year":"","banger":"","versus":"","lanes":""}}`;

/** Roast lines and one note per slide. Numbers may only come from the facts code counted; bad lines are dropped one by one. */
export function writeRoast(rf: RoastFacts, material: RoastMaterial): Promise<{ lines: string[]; notes: Notes } | null> {
  return callJson(ROAST_TASK, { facts: rf.facts, words: rf.words, material }, 1800, (raw) => {
    const lines = parseRoast(raw, rf.facts, rf.words);
    const notes = cleanNotes((raw as { notes?: unknown } | null)?.notes, rf.facts, rf.words);
    return lines.length >= 2 || Object.keys(notes).length >= 3 ? { lines, notes } : null;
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

/** A one line bio and a two sentence intro for the portfolio page, built from what the user actually posted. The user can edit both. */
export function writeBio(input: BioInput): Promise<{ bio: string; intro: string } | null> {
  // Their X bio is left out on purpose: it is full of contact lines and tags that make a portfolio look like a profile dump.
  const { xBio: _skip, ...rest } = input;
  const { facts, words } = bioFacts({ ...input, xBio: null });
  return callJson(
    'Write a portfolio headline bio and an intro for this X user, first person, from their top posts. ' +
      'bio: ONE clean line under 80 characters that says what they do, the way a sharp personal site would, for example "I build small apps and ship them before the deadline." or "I cook West African food for people who say they cannot cook." ' +
      'No contact info, no handles, no links, no "DM", no list of roles separated by pipes or slashes, no buzzwords. ' +
      'intro: exactly 2 short sentences naming concrete things from their top posts (the projects, wins or topics they actually posted about) and what they are heading toward (personas). ' +
      'Every fact and number must appear in the input; never invent achievements, employers or numbers. ' +
      'Banned: passionate, enthusiast, lover of, journey, innovative, driven, guru, thought leader, hashtags, emoji, hyphens or dashes as punctuation. ' +
      'Return {"bio":"","intro":""}',
    rest,
    700,
    (raw) => {
      const r = parseBio(raw, facts, words);
      if (!r) return null;
      if (r.bio.length > 100 || /@|https?:|www\.|\bdm\b|contact|\||\s\/\s|airdrop/i.test(r.bio)) return null;
      return r;
    },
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
