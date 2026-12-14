import type { Config } from '@netlify/functions';
import { env } from '../lib/env';
import { fail, json, messages, safely } from '../lib/http';
import { getPageByHandle, getStory } from '../lib/store';

// One real story anyone can replay without signing in: the owner's own, and only while their page is published.
// No other user's story is ever served here.
export default async (req: Request) =>
  safely(async () => {
    const handle = env.showcaseHandle;
    if (!handle) return fail(messages.notFound, 404);
    const page = await getPageByHandle(handle);
    if (!page || !page.published) return fail(messages.notFound, 404);
    if (new URL(req.url).searchParams.get('meta') === '1') {
      return json({ handle: (page.data as { handle?: string })?.handle ?? handle }, 200, { 'cache-control': 'public, max-age=120' });
    }
    const story = await getStory(page.user_id);
    if (!story) return fail(messages.notFound, 404);
    return json({ story }, 200, { 'cache-control': 'public, max-age=120' });
  });

export const config: Config = { path: '/api/showcase' };
