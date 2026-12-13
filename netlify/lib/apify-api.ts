import { collectMonths, monthWindows, pool, readMonth, wasSkipped, type ApifyItem, type OwnRead } from '../../src/core/apify';
import { env } from './env';
import { guard, record } from './spend';

const PER_RUN = 50; // the most posts one run returns on Apify's free plan
const API = 'https://api.apify.com/v2';

// Runs at once. On Apify's free plan the actor skips runs when its free queue is busy, so keep this low.
function runsAtOnce(): number {
  const n = Number(process.env.APIFY_CONCURRENCY);
  return Number.isInteger(n) && n > 0 ? Math.min(n, 5) : 2;
}

/** Searches per month: enough to walk a busy month this year, a lighter look at last year. */
function stepsFor(year: number, thisYear: number): number {
  return year === thisYear ? 6 : 3;
}

function inputFor(actor: string, query: string): Record<string, unknown> {
  // The default (kaito) actor takes one search string; apidojo style actors take a list.
  if (/kaito/i.test(actor)) return { twitterContent: query, maxItems: PER_RUN, queryType: 'Latest' };
  return { searchTerms: [query], maxItems: PER_RUN, sort: 'Latest' };
}

interface Run {
  id: string;
  status: string;
  statusMessage?: string;
  defaultDatasetId: string;
}

async function call<T>(url: string, init: RequestInit = {}, ms = 140_000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, {
      ...init,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.apifyToken}`, ...(init.headers ?? {}) },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error('apify', res.status, (await res.text()).slice(0, 200));
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    console.error('apify', err instanceof Error ? err.message : err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type Attempt = ApifyItem[] | 'skipped' | null;

/** One actor run: start it, wait for it, then read its items. */
async function runOnce(query: string): Promise<Attempt> {
  const actor = env.apifyActor;
  await guard(PER_RUN * env.prices.apifyPerPost);
  const started = await call<{ data: Run }>(`${API}/acts/${encodeURIComponent(actor)}/runs?waitForFinish=120`, {
    method: 'POST',
    body: JSON.stringify(inputFor(actor, query)),
  });
  let run = started?.data ?? null;
  if (run && (run.status === 'READY' || run.status === 'RUNNING')) {
    run = (await call<{ data: Run }>(`${API}/actor-runs/${run.id}?waitForFinish=60`, {}, 70_000))?.data ?? null;
  }
  if (!run || run.status !== 'SUCCEEDED') return null;
  if (wasSkipped(run.statusMessage)) return 'skipped';
  const items = await call<unknown>(`${API}/datasets/${run.defaultDatasetId}/items?clean=true&format=json`, {}, 60_000);
  if (!Array.isArray(items)) return null;
  await record('apify', items.length * env.prices.apifyPerPost);
  return items as ApifyItem[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A search runner shared by every month of one read. A skipped run is tried again after a pause.
 * When several searches in a row are skipped, Apify's limit is reached: stop asking and let the
 * remaining months be missing. Budget errors are thrown so the read stops cleanly.
 */
function searcher() {
  let skippedInARow = 0;
  let stopped = false;
  return async (query: string): Promise<ApifyItem[] | null> => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (stopped) return null;
      const r = await runOnce(query);
      if (r === null) return null;
      if (r !== 'skipped') {
        skippedInARow = 0;
        return r;
      }
      if (++skippedInARow >= 6) {
        stopped = true;
        console.error('apify: runs keep being skipped, stopping this read');
        return null;
      }
      await sleep(3000 * (attempt + 1));
    }
    return null;
  };
}

/**
 * Read the user's own public posts, one month at a time, for every year in `years` up to `now`.
 * A month that fails is left out (listed in missingMonths), it never stops the read.
 * Returns null when Apify is not set up or not a single month could be read, so the caller can fall back.
 */
export async function readOwnPostsFromApify(
  handle: string,
  years: number[],
  now = new Date(),
  onMonth?: (done: number, total: number) => void,
): Promise<OwnRead | null> {
  if (!env.apifyToken) return null;
  const thisYear = now.getUTCFullYear();
  // Newest months first, so if Apify runs out part way the months that matter most are already read.
  const windows = years.flatMap((y) => monthWindows(y, now)).sort((a, b) => b.start - a.start);
  const search = searcher();
  let done = 0;
  const results = await pool(windows, runsAtOnce(), async (w) => {
    const r = await readMonth(w, handle, search, stepsFor(w.year, thisYear));
    onMonth?.(++done, windows.length);
    return r;
  });
  return collectMonths(results, handle);
}
