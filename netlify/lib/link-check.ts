import { linkStatus } from '../../src/core/links';
import type { LinkStatus } from '../../src/core/types';
import { sql } from './db';

const TIMEOUT_MS = 4000;
const AT_ONCE = 20;
const FRESH_DAYS = 7;

async function fetchStatus(url: string, method: 'HEAD' | 'GET'): Promise<{ status?: number; error?: 'timeout' | 'dns' | 'network' }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; SomedayLinkCheck/1.0)' },
    });
    res.body?.cancel().catch(() => {});
    return { status: res.status };
  } catch (err) {
    const e = err as { name?: string; cause?: { code?: string } };
    if (e.name === 'AbortError') return { error: 'timeout' };
    if (e.cause?.code === 'ENOTFOUND') return { error: 'dns' };
    return { error: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

/** HEAD first; some servers refuse HEAD, so GET before deciding anything. */
export async function checkOne(url: string): Promise<LinkStatus> {
  const head = await fetchStatus(url, 'HEAD');
  const first = linkStatus(head);
  if (first === 'alive') return first;
  if (head.error === 'dns') return 'dead';
  return linkStatus(await fetchStatus(url, 'GET'));
}

/** Check links, reusing results other users already paid for in time. */
export async function checkLinks(urls: string[]): Promise<Map<string, LinkStatus>> {
  const unique = [...new Set(urls)];
  const result = new Map<string, LinkStatus>();
  if (unique.length === 0) return result;
  const cached = await sql()<{ url: string; status: LinkStatus }>`
    select url, status from link_checks
    where url = any(${unique}) and checked_at > now() - make_interval(days => ${FRESH_DAYS})`;
  for (const row of cached) result.set(row.url, row.status);
  const todo = unique.filter((u) => !result.has(u));
  for (let i = 0; i < todo.length; i += AT_ONCE) {
    const batch = todo.slice(i, i + AT_ONCE);
    const statuses = await Promise.all(batch.map(checkOne));
    for (let j = 0; j < batch.length; j++) {
      result.set(batch[j], statuses[j]);
      await sql()`insert into link_checks (url, status) values (${batch[j]}, ${statuses[j]})
        on conflict (url) do update set status = excluded.status, checked_at = now()`;
    }
  }
  return result;
}
