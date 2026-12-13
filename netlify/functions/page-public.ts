import type { Config, Context } from '@netlify/functions';
import { fail, json, messages, safely } from '../lib/http';
import type { PageData } from '../lib/page-data';
import { userIdFrom } from '../lib/session';
import { getPageByHandle } from '../lib/store';
import { refreshIfStale } from '../lib/page-build';

// A portfolio page, served from Netlify Database. Drafts are visible only to their owner.
export default async (req: Request, context: Context) =>
  safely(async () => {
    const found = await getPageByHandle<PageData>(context.params.handle ?? '');
    // A page built from an older story is rebuilt on its next visit, so its numbers match the story.
    const page = found ? await refreshIfStale(found.user_id, found) : null;
    const isOwner = !!page && userIdFrom(req) === page.user_id;
    if (!page || (!page.published && !isOwner)) return fail(messages.notFound, 404);
    return json(
      { page: page.data, published: page.published, isOwner, netlifySiteUrl: page.netlify_site_url },
      200,
      page.published && !isOwner ? { 'cache-control': 'public, max-age=60' } : {},
    );
  });

export const config: Config = { path: '/api/u/:handle' };
