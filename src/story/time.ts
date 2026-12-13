// Counting done in the browser, so days and hours are in the reader's own time.

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MIN_POSTS_FOR_TIMES = 8;

export interface Point {
  t: string;
  views: number | null;
  likes: number;
}

export interface BestTimes {
  metric: 'views' | 'likes';
  posts: number; // how many posts the averages are built from
  day: { day: number; avg: number; n: number };
  hour: { hour: number; avg: number; n: number };
}

function best(groups: Map<number, number[]>, minN: number): { key: number; avg: number; n: number } | null {
  let top: { key: number; avg: number; n: number } | null = null;
  for (const [key, vals] of groups) {
    if (vals.length < minN) continue;
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    if (!top || avg > top.avg) top = { key, avg, n: vals.length };
  }
  return top;
}

/** Best weekday and hour by average views per post (likes when X gave too few views). Null under 8 posts. */
export function bestTimes(timeline: Point[] | undefined, tz?: string): BestTimes | null {
  if (!timeline) return null;
  const withViews = timeline.filter((p) => p.views !== null);
  const metric: BestTimes['metric'] = withViews.length >= MIN_POSTS_FOR_TIMES ? 'views' : 'likes';
  const pts = metric === 'views' ? withViews : timeline;
  if (pts.length < MIN_POSTS_FOR_TIMES) return null;

  const fmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: 'numeric', hourCycle: 'h23', timeZone: tz });
  const dayIndex: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const days = new Map<number, number[]>();
  const hrs = new Map<number, number[]>();
  for (const p of pts) {
    const parts = fmt.formatToParts(new Date(p.t));
    const wd = dayIndex[parts.find((x) => x.type === 'weekday')?.value ?? ''];
    const h = Number(parts.find((x) => x.type === 'hour')?.value) % 24;
    if (wd === undefined || Number.isNaN(h)) continue;
    const v = metric === 'views' ? (p.views ?? 0) : p.likes;
    days.set(wd, [...(days.get(wd) ?? []), v]);
    hrs.set(h, [...(hrs.get(h) ?? []), v]);
  }
  const day = best(days, 2) ?? best(days, 1);
  const hour = best(hrs, 2) ?? best(hrs, 1);
  if (!day || !hour) return null;
  return {
    metric,
    posts: pts.length,
    day: { day: day.key, avg: day.avg, n: day.n },
    hour: { hour: hour.key, avg: hour.avg, n: hour.n },
  };
}

export function hourLabel(h: number): string {
  if (h === 0) return 'midnight';
  if (h === 12) return 'noon';
  return `${h % 12} ${h < 12 ? 'am' : 'pm'}`;
}

/** "7 months", "over a year", "3 years": how long ago a post was written. */
export function agoLabel(iso: string, now = Date.now()): string {
  const months = Math.floor((now - new Date(iso).getTime()) / (30.44 * 86_400_000));
  if (months < 1) return 'weeks';
  if (months < 12) return months === 1 ? '1 month' : `${months} months`;
  if (months < 24) return 'over a year';
  return `${Math.floor(months / 12)} years`;
}

/** Change from then to now as a whole percent, or null when there is nothing to compare against. */
export function change(then: number, now: number): number | null {
  if (!then) return null;
  return Math.round(((now - then) / then) * 100);
}
