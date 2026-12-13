import { busiestMonth, byMonth, engagement, inYear, readingMinutes, topAuthors } from './stats';
import type { LinkTally } from './links';
import type { Lane, MonthCount, Persona, Post } from './types';

export const YEAR = 2026;
export const MIN_PILE_FOR_PERSONAS = 15;

export interface PostPreview {
  id: string;
  text: string;
  createdAt: string;
  authorHandle: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  metrics: Post['metrics'];
  url: string | null;
}

export function preview(p: Post): PostPreview {
  return {
    id: p.id,
    text: p.text,
    createdAt: p.createdAt,
    authorHandle: p.authorHandle,
    authorName: p.authorName ?? null,
    authorAvatar: p.authorAvatar ?? null,
    metrics: p.metrics,
    url: p.authorHandle ? `https://x.com/${p.authorHandle}/status/${p.id}` : null,
  };
}

export type NoteKey = 'become' | 'count' | 'accounts' | 'forgotten' | 'made' | 'year' | 'banger' | 'versus' | 'lanes';

export interface Story {
  /** Shape version. Stories below STORY_VERSION are read again on the next visit. */
  version?: number;
  year: number;
  user: { handle: string; name: string | null; avatar: string | null };
  saves: {
    read: number; // how many bookmarks were read from X
    cap: number; // the most we read
    capped: boolean; // true when there may be older saves we did not read
    thisYear: number; // saves whose post was written this year
    months: MonthCount[];
    busiestMonth: MonthCount | null;
    topAuthors: { handle: string; count: number; name: string | null; avatar: string | null }[];
  };
  smallPile: boolean;
  personas: (Persona & { proof: PostPreview[] })[];
  roast: string[];
  reading: { minutes: number; estimate: true };
  links: LinkTally;
  made: {
    posts: number;
    views: number; // sum of views X returned
    postsWithViews: number;
    likes: number;
    busiestMonth: MonthCount | null;
    best: PostPreview | null; // the most viewed post (most liked when X gave no views)
    /** What `best` and `bangers` were ranked by. */
    rankedBy?: 'views' | 'likes';
    bangers: PostPreview[];
  } | null;
  lanes: (Lane & { proof: PostPreview[] })[];

  // ---- Added Dec 13 (depth pass). Optional so stories stored before this still render. ----

  /** Saves in the pile whose post is 90+ days old, oldest first, up to 3. "Posted 7 months ago. Still here." */
  forgotten?: PostPreview[];
  /** Every own post this year as compact points, so the browser can chart months, weekdays and hours in local time. */
  timeline?: { t: string; views: number | null; likes: number }[];
  /** Own posts per month this year, and the months where we hit the per month read limit (show "50+"). */
  madeMonths?: { months: MonthCount[]; cappedMonths: number[]; /** months we could not read at all: show them as unknown, not 0 */ missingMonths?: number[] };
  /** Same numbers for last year, for the "you vs 2025" slide. Null when last year could not be read. */
  /** Where this year's own posts came from. Only an X timeline read can be grown with newer posts later. */
  ownRead?: { source: 'x' | 'apify'; year: number; at: string };
  /** One line per slide, written by the AI from the real year and checked like the roast. Shown after the number. */
  notes?: Partial<Record<NoteKey, string>>;
  /** When this story was built. Portfolio pages built from an older story are rebuilt. */
  readAt?: string;
  lastYear?: {
    year: number;
    posts: number;
    views: number;
    likes: number;
    best: PostPreview | null;
    months: MonthCount[];
    cappedMonths: number[];
    /** months we could not read at all: show them as unknown, not 0 */
    missingMonths?: number[];
  } | null;
}

export interface StoryInput {
  user: Story['user'];
  saves: Post[];
  cap: number;
  ownPosts: Post[] | null; // null when the user's posts could not be read
  personas: Persona[];
  lanes: Lane[];
  roast: string[];
  links: LinkTally;
  /** Saves still in the pile (not swiped away). Defaults to `saves`. */
  pile?: Post[];
  /** Which years of own posts were read, with months that hit the read limit. Missing year = not read. */
  ownYears?: Record<number, { cappedMonths: number[]; missingMonths?: number[] }> | null;
  /** The time of the read. Defaults to now. */
  now?: Date;
}

export const FORGOTTEN_AFTER_DAYS = 90;

/** Saves in the pile whose post is at least 90 days old, oldest first. */
export function forgottenSaves(pile: Post[], now: Date, n = 3): Post[] {
  const cutoff = now.getTime() - FORGOTTEN_AFTER_DAYS * 86_400_000;
  return pile
    .filter((p) => {
      const t = new Date(p.createdAt).getTime();
      return t > 0 && t <= cutoff;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, n);
}

/** Bump when the story gains fields the app needs, so older stored stories are read again. */
export const STORY_VERSION = 4;

/** True when a stored story was built before the current shape and should be read again. */
export function isStale(story: Pick<Story, 'version' | 'timeline'> | null): boolean {
  return !!story && (!story.timeline || (story.version ?? 1) < STORY_VERSION);
}

/** What to rank own posts by: views when X gave views for most of them, likes otherwise. */
export function rankBy(posts: Post[]): 'views' | 'likes' {
  const withViews = posts.filter((p) => p.metrics.views !== null).length;
  return posts.length > 0 && withViews * 2 >= posts.length ? 'views' : 'likes';
}

/** Own posts biggest first: by views (a post without views counts as 0), likes break ties; or by likes. */
export function biggest(posts: Post[], by = rankBy(posts)): Post[] {
  return [...posts].sort((a, b) =>
    by === 'views'
      ? (b.metrics.views ?? 0) - (a.metrics.views ?? 0) || b.metrics.likes - a.metrics.likes || engagement(b) - engagement(a)
      : b.metrics.likes - a.metrics.likes || engagement(b) - engagement(a),
  );
}

/** The biggest post, or null. */
export function bestPost(posts: Post[]): Post | null {
  return biggest(posts)[0] ?? null;
}

/** Totals for one year of own posts. */
export function yearTotals(posts: Post[], year: number, cappedMonths: number[], missingMonths: number[] = []): NonNullable<Story['lastYear']> {
  const best = bestPost(posts);
  return {
    year,
    posts: posts.length,
    views: posts.reduce((s, p) => s + (p.metrics.views ?? 0), 0),
    likes: posts.reduce((s, p) => s + p.metrics.likes, 0),
    best: best ? preview(best) : null,
    months: byMonth(posts),
    cappedMonths: [...cappedMonths].sort((a, b) => a - b),
    missingMonths: [...missingMonths].sort((a, b) => a - b),
  };
}

function proof(ids: string[], pool: Post[], n: number): PostPreview[] {
  const byId = new Map(pool.map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter((p): p is Post => !!p).slice(0, n).map(preview);
}

/** Put every counted fact and every AI piece together into one stored story. */
export function buildStory(input: StoryInput): Story {
  const thisYear = inYear(input.saves, YEAR);
  const authorInfo = new Map<string, Post>();
  for (const p of input.saves) {
    const key = p.authorHandle ?? p.authorId;
    const had = authorInfo.get(key);
    if (!had || (!had.authorName && p.authorName)) authorInfo.set(key, p);
  }
  const own = input.ownPosts ? inYear(input.ownPosts, YEAR) : null;
  const now = input.now ?? new Date();
  const lastYearRead = input.ownPosts && input.ownYears?.[YEAR - 1];
  const ownBest = own ? bestPost(own) : null;

  return {
    version: STORY_VERSION,
    year: YEAR,
    user: input.user,
    saves: {
      read: input.saves.length,
      cap: input.cap,
      capped: input.saves.length >= input.cap,
      thisYear: thisYear.length,
      months: byMonth(thisYear),
      busiestMonth: busiestMonth(thisYear),
      topAuthors: topAuthors(input.saves, 3).map((a) => ({
        ...a,
        name: authorInfo.get(a.handle)?.authorName ?? null,
        avatar: authorInfo.get(a.handle)?.authorAvatar ?? null,
      })),
    },
    smallPile: input.saves.length < MIN_PILE_FOR_PERSONAS,
    personas: input.personas.map((p) => ({ ...p, proof: proof(p.postIds, input.saves, 3) })),
    roast: input.roast,
    reading: { minutes: readingMinutes(input.saves), estimate: true },
    links: input.links,
    made: own
      ? {
          posts: own.length,
          views: own.reduce((s, p) => s + (p.metrics.views ?? 0), 0),
          postsWithViews: own.filter((p) => p.metrics.views !== null).length,
          likes: own.reduce((s, p) => s + p.metrics.likes, 0),
          busiestMonth: busiestMonth(own),
          best: ownBest ? preview(ownBest) : null,
          rankedBy: rankBy(own),
          bangers: biggest(own).slice(0, 8).map(preview),
        }
      : null,
    lanes: own ? input.lanes.map((l) => ({ ...l, proof: proof(l.postIds, own, 2) })) : [],
    forgotten: forgottenSaves(input.pile ?? input.saves, now, 3).map(preview),
    timeline: own
      ? [...own]
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map((p) => ({ t: p.createdAt, views: p.metrics.views, likes: p.metrics.likes }))
      : [],
    madeMonths: own
      ? {
          months: byMonth(own),
          cappedMonths: [...(input.ownYears?.[YEAR]?.cappedMonths ?? [])].sort((a, b) => a - b),
          missingMonths: [...(input.ownYears?.[YEAR]?.missingMonths ?? [])].sort((a, b) => a - b),
        }
      : undefined,
    lastYear:
      lastYearRead && input.ownPosts
        ? yearTotals(inYear(input.ownPosts, YEAR - 1), YEAR - 1, lastYearRead.cappedMonths, lastYearRead.missingMonths ?? [])
        : null,
  };
}

export type SlideKind =
  | 'count'
  | 'month'
  | 'accounts'
  | 'persona'
  | 'roast'
  | 'debt'
  | 'turn'
  | 'lanes'
  | 'forgotten' // a save from months ago, still in the pile
  | 'year' // own posts month by month, best weekday and hour
  | 'banger' // the biggest own post, full screen
  | 'versus' // this year against last year
  | 'become' // who your saves say you were trying to be, before any number
  | 'site' // a preview of the portfolio page we built from the year
  | 'share';

export interface Slide {
  kind: SlideKind;
  index?: number; // which persona
}

/** The tap through order. Slides with nothing true to say are left out. */
export function slides(story: Story): Slide[] {
  // Who you were trying to be comes first, then the saves, then what you actually made, then the verdict and your page.
  const out: Slide[] = [];
  if (story.personas.length > 0) out.push({ kind: 'become' });
  story.personas.forEach((_, index) => out.push({ kind: 'persona', index }));
  out.push({ kind: 'count' });
  if (story.saves.busiestMonth && story.saves.busiestMonth.count > 0) out.push({ kind: 'month' });
  if (story.saves.topAuthors.length > 0) out.push({ kind: 'accounts' });
  if (story.forgotten && story.forgotten.length > 0) out.push({ kind: 'forgotten' });
  if (story.reading.minutes > 0 || story.links.total > 0) out.push({ kind: 'debt' });
  const made = story.made && story.made.posts > 0 ? story.made : null;
  if (made) {
    out.push({ kind: 'turn' });
    if (story.madeMonths && story.madeMonths.months.some((m) => m.count > 0)) out.push({ kind: 'year' });
    if (made.best) out.push({ kind: 'banger' });
    const ly = story.lastYear;
    if (ly && (ly.posts > 0 || ly.views > 0 || ly.likes > 0)) out.push({ kind: 'versus' });
  }
  if (story.lanes.length > 0) out.push({ kind: 'lanes' });
  if (story.roast.length > 0) out.push({ kind: 'roast' });
  if (made || story.personas.length > 0) out.push({ kind: 'site' });
  out.push({ kind: 'share' });
  return out;
}
