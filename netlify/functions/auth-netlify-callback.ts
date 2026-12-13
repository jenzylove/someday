import { refreshIfStale } from '../lib/page-build';
import type { Config } from '@netlify/functions';
import { env } from '../lib/env';
import { redirect, safely } from '../lib/http';
import { deployToNewSite, netlifyToken } from '../lib/netlify-api';
import type { PageData } from '../lib/page-data';
import { clearCookie, readFlow, userIdFrom } from '../lib/session';
import { renderStaticPage } from '../lib/static-page';
import { getPageByUser, setSiteUrl } from '../lib/store';

// Netlify sends the person back here. We deploy their page into their own account straight away
// and never store their Netlify token.
export default async (req: Request) =>
  safely(async () => {
    const url = new URL(req.url);
    const clear = clearCookie('sd_nf_flow');
    const userId = userIdFrom(req);
    const flow = readFlow(req, 'sd_nf_flow');
    const page = userId ? await refreshIfStale(userId, await getPageByUser<PageData>(userId)) : null;
    if (!page) return redirect('/app', { 'set-cookie': clear });
    const back = `/u/${page.handle}`;
    const code = url.searchParams.get('code');
    if (!flow || !code || url.searchParams.get('state') !== flow.state) {
      return redirect(`${back}?claim=failed`, { 'set-cookie': clear });
    }
    try {
      const token = await netlifyToken(code);
      const siteUrl = await deployToNewSite(token, renderStaticPage(page.data, env.siteUrl));
      await setSiteUrl(page.user_id, siteUrl);
      return redirect(`${back}?claim=done`, { 'set-cookie': clear });
    } catch (err) {
      console.error('claim', err);
      return redirect(`${back}?claim=failed`, { 'set-cookie': clear });
    }
  });

export const config: Config = { path: '/api/auth/netlify/callback' };
