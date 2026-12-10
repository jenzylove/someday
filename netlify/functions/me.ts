import type { Config } from '@netlify/functions';
import { json, safely } from '../lib/http';
import { userIdFrom } from '../lib/session';
import { getPageByUser, getProgress, getUser, pileCounts } from '../lib/store';

// Who is signed in and how far along they are. Signed out visitors get { user: null }.
export default async (req: Request) =>
  safely(async () => {
    const id = userIdFrom(req);
    const user = id ? await getUser(id) : null;
    if (!user) return json({ user: null });
    const [progress, counts, page] = await Promise.all([getProgress(user.id), pileCounts(user.id), getPageByUser(user.id)]);
    return json({
      user: { handle: user.handle, name: user.name, avatar: user.avatar_url },
      progress,
      pile: counts,
      page: page ? { published: page.published, netlifySiteUrl: page.netlify_site_url } : null,
    });
  });

export const config: Config = { path: '/api/me' };
