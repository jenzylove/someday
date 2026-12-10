import type { Config, Context } from '@netlify/functions';
import { fail, json, messages, safely } from '../lib/http';
import type { PageData } from '../lib/page-data';
import { userIdFrom } from '../lib/session';
import { getPageByHandle } from '../lib/store';

// A portfolio page, served from Netlify Database. Drafts are visible only to their owner.
export default async (req: Request, context: Context) =>
  safely(async () => {
    const page = await getPageByHandle<PageData>(context.params.handle ?? '');
    const isOwner = !!page && userIdFrom(req) === page.user_id;
    if (!page || (!page.published && !isOwner)) return fail(messages.notFound, 404);
    return json(
      { page: page.data, published: page.published, isOwner, netlifySiteUrl: page.netlify_site_url },
      200,
      page.published && !isOwner ? { 'cache-control': 'public, max-age=60' } : {},
    );
  });

export const config: Config = { path: '/api/u/:handle' };
