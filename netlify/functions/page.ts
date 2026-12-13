import type { Config } from '@netlify/functions';
import { requireUser } from '../lib/auth';
import { fail, json, messages, readBody, safely } from '../lib/http';
import { refreshIfStale, savePage, type PageEdits } from '../lib/page-build';
import type { PageData } from '../lib/page-data';
import { getPageByUser, setPublished } from '../lib/store';

// GET: the owner's page (draft or live), rebuilt if the story is newer. POST: build or update it. POST /publish: make it public.
export default async (req: Request) =>
  safely(async () => {
    const userId = requireUser(req);
    if (userId instanceof Response) return userId;
    const url = new URL(req.url);

    if (req.method === 'GET') {
      const page = await refreshIfStale(userId, await getPageByUser<PageData>(userId));
      return json({ page });
    }
    if (req.method !== 'POST') return fail(messages.badRequest, 405);

    if (url.pathname.endsWith('/publish')) {
      const body = await readBody<{ published?: boolean }>(req);
      const page = await getPageByUser(userId);
      if (!page) return fail(messages.notReady, 404);
      await setPublished(userId, body?.published !== false);
      return json({ ok: true, published: body?.published !== false });
    }

    const page = await savePage(userId, (await readBody<PageEdits>(req)) ?? {});
    if (!page) return fail(messages.notReady, 404);
    return json({ page: { ...page } });
  });

export const config: Config = { path: ['/api/page', '/api/page/publish'] };
