import type { LinkStatus } from './types';

/**
 * Turn the result of fetching a link into a status. Sites that refuse bots
 * (401, 403, 429) or time out are "blocked": we could not check them, so they
 * are never counted as dead.
 */
export function linkStatus(result: { status?: number; error?: 'timeout' | 'dns' | 'network' }): LinkStatus {
  if (result.error === 'dns') return 'dead';
  if (result.error) return 'blocked';
  const s = result.status ?? 0;
  if (s >= 200 && s < 400) return 'alive';
  if (s === 404 || s === 410) return 'dead';
  return 'blocked';
}

export interface LinkTally {
  total: number;
  alive: number;
  dead: number;
  blocked: number;
}

export function tallyLinks(statuses: LinkStatus[]): LinkTally {
  const t: LinkTally = { total: statuses.length, alive: 0, dead: 0, blocked: 0 };
  for (const s of statuses) t[s]++;
  return t;
}
