import type { Config } from '@netlify/functions';
import { isStale } from '../../src/core/story';
import { json, safely } from '../lib/http';
import { userIdFrom } from '../lib/session';
import { getPageByUser, getProgress, getStory, getUser, pileCounts, setProgress } from '../lib/store';

/**
 * A story built before the current shape (no timeline, or an older version) is read again in the
 * background instead of being served. Progress goes to "queued" so the app shows the reading screen.
 */
async function rereadIfStale(req: Request, userId: string): Promise<boolean> {
  if (!isStale(await getStory(userId))) return false;
  await setProgress(userId, 'queued', 0, 0);
  try {
    await fetch(new URL('/.netlify/functions/read-background', req.url), {
      method: 'POST',
      headers: { cookie: req.headers.get('cookie') ?? '' },
    });
  } catch (err) {
    console.error('reread', err);
  }
  return true;
}

// Who is signed in and how far along they are. Signed out visitors get { user: null }.
export default async (req: Request) =>
  safely(async () => {
    const id = userIdFrom(req);
    const user = id ? await getUser(id) : null;
    if (!user) return json({ user: null });
    let progress = await getProgress(user.id);
    if (progress?.step === 'done' && (await rereadIfStale(req, user.id))) progress = await getProgress(user.id);
    const [counts, page] = await Promise.all([pileCounts(user.id), getPageByUser(user.id)]);
    return json({
      user: { handle: user.handle, name: user.name, avatar: user.avatar_url },
      progress,
      pile: counts,
      page: page ? { published: page.published, netlifySiteUrl: page.netlify_site_url } : null,
    });
  });

export const config: Config = { path: '/api/me' };
