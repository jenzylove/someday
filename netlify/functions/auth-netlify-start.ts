import type { Config } from '@netlify/functions';
import { randomToken } from '../lib/crypto';
import { env } from '../lib/env';
import { redirect, safely } from '../lib/http';
import { netlifyAuthorizeUrl } from '../lib/netlify-api';
import { flowCookie, userIdFrom } from '../lib/session';
import { getPageByUser } from '../lib/store';

// Starts "Put it on my own Netlify site". The person signs in to Netlify, or makes a free account there.
export default async (req: Request) =>
  safely(async () => {
    const userId = userIdFrom(req);
    if (!userId) return redirect('/');
    const page = await getPageByUser(userId);
    if (!page) return redirect('/app');
    if (!env.netlifyClientId) return redirect(`/u/${page.handle}?claim=unavailable`);
    const state = randomToken(16);
    return redirect(netlifyAuthorizeUrl(state), { 'set-cookie': flowCookie('sd_nf_flow', { state }) });
  });

export const config: Config = { path: '/api/auth/netlify/start' };
