import type { Persona } from './types';

export type Facts = Record<string, number>;

/** Facts the roast may use. Every value is counted by code. */
export function roastFacts(input: {
  saves: number;
  personas: Persona[];
  readingMinutes: number;
  deadLinks: number;
  topAuthor: { handle: string; count: number } | null;
  ownPosts: number;
  cleared: number;
}): Facts {
  const facts: Facts = {
    saves: input.saves,
    reading_hours: Math.round(input.readingMinutes / 60),
    dead_links: input.deadLinks,
    own_posts: input.ownPosts,
    cleared: input.cleared,
  };
  if (input.topAuthor) facts[`saves_from_${input.topAuthor.handle}`] = input.topAuthor.count;
  input.personas.forEach((p, i) => {
    facts[`persona_${i + 1}_saves`] = p.postIds.length;
  });
  return facts;
}

const ALWAYS_OK = new Set([2026, 2027]);

/** Every number written in the line must be one of the facts. Stops the AI inventing stats. */
export function usesOnlyFacts(line: string, facts: Facts): boolean {
  const allowed = new Set([...Object.values(facts), ...ALWAYS_OK]);
  const found = line.replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(?:\.\d+)?/g) ?? [];
  return found.every((n) => allowed.has(Number(n)));
}

/** Plain lines written by code, used when the AI fails or every AI line is rejected. */
export function fallbackRoast(facts: Facts, personas: Persona[]): string[] {
  const lines: string[] = [];
  if (personas[0]) lines.push(`${facts.persona_1_saves} saves say you are ${personas[0].name}. ${facts.cleared} cleared.`);
  if (facts.reading_hours > 0) lines.push(`Your pile is ${facts.reading_hours} hours of reading. Bold of you.`);
  if (facts.dead_links > 0) lines.push(`${facts.dead_links} of your saved links are already gone.`);
  if (lines.length < 3) lines.push(`${facts.saves} saves. ${facts.own_posts} posts of your own.`);
  return lines.slice(0, 3);
}
