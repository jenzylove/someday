import type { Config } from '@netlify/functions';
import { requireUser } from '../lib/auth';
import { json, safely } from '../lib/http';
import { getProgress, pileCounts } from '../lib/store';

// `bookmarks` is the real count for the bookmarks step: read so far while it runs, then how many were
// read in total once later steps take over the done/total fields.
export default async (req: Request) =>
  safely(async () => {
    const id = requireUser(req);
    if (id instanceof Response) return id;
    const progress = await getProgress(id);
    if (!progress) return json({ progress: null });
    let bookmarks: { done: number; total: number };
    if (progress.step === 'bookmarks') {
      bookmarks = { done: progress.done, total: progress.total };
    } else {
      const counts = await pileCounts(id);
      const read = Object.values(counts).reduce((s, n) => s + n, 0);
      bookmarks = { done: read, total: read };
    }
    return json({ progress: { ...progress, bookmarks } });
  });

export const config: Config = { path: '/api/progress' };
