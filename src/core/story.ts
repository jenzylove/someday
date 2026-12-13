import { bangers, busiestMonth, byMonth, engagement, inYear, readingMinutes, topAuthors } from './stats';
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

export interface Story {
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
    best: PostPreview | null;
    bangers: PostPreview[];
  } | null;
  lanes: (Lane & { proof: PostPreview[] })[];

  // ---- Added Dec 13 (depth pass). Optional so stories stored before this still render. ----

  /** Saves in the pile whose post is 90+ days old, oldest first, up to 3. "Posted 7 months ago. Still here." */
  forgotten?: PostPreview[];
  /** Every own post this year as compact points, so the browser can chart months, weekdays and hours in local time. */
  timeline?: { t: string; views: number | null; likes: number }[];
  /** Own posts per month this year, and the months where we hit the per month read limit (show "50+"). */
  madeMonths?: { months: MonthCount[]; cappedMonths: number[] };
  /** Same numbers for last year, for the "you vs 2025" slide. Null when last year could not be read. */
  lastYear?: {
    year: number;
    posts: number;
    views: number;
    likes: number;
    best: PostPreview | null;
    months: MonthCount[];
    cappedMonths: number[];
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

  return {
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
          best: own.length ? preview([...own].sort((a, b) => engagement(b) - engagement(a))[0]) : null,
          bangers: bangers(own, 6).map(preview),
        }
      : null,
    lanes: own ? input.lanes.map((l) => ({ ...l, proof: proof(l.postIds, own, 2) })) : [],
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
  | 'share';

export interface Slide {
  kind: SlideKind;
  index?: number; // which persona
}

/** The tap through order. Slides with nothing true to say are left out. */
export function slides(story: Story): Slide[] {
  const out: Slide[] = [{ kind: 'count' }];
  if (story.saves.busiestMonth && story.saves.busiestMonth.count > 0) out.push({ kind: 'month' });
  if (story.saves.topAuthors.length > 0) out.push({ kind: 'accounts' });
  story.personas.forEach((_, index) => out.push({ kind: 'persona', index }));
  if (story.roast.length > 0) out.push({ kind: 'roast' });
  if (story.reading.minutes > 0 || story.links.total > 0) out.push({ kind: 'debt' });
  if (story.made && story.made.posts > 0) out.push({ kind: 'turn' });
  if (story.lanes.length > 0) out.push({ kind: 'lanes' });
  out.push({ kind: 'share' });
  return out;
}
