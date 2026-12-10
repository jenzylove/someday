import type { Config } from '@netlify/functions';
import { redirect, safely } from '../lib/http';
import { clearCookie, readFlow, sessionCookie } from '../lib/session';
import { upsertUser } from '../lib/store';
import { exchangeCode, me, sealTokens } from '../lib/x-api';

// X sends the person back here after they allow Someday.
export default async (req: Request) =>
  safely(async () => {
    const url = new URL(req.url);
    const flow = readFlow(req, 'sd_x_flow');
    const code = url.searchParams.get('code');
    const clear = clearCookie('sd_x_flow');
    if (url.searchParams.get('error')) return redirect('/?signin=cancelled', { 'set-cookie': clear });
    if (!flow || !code || url.searchParams.get('state') !== flow.state) {
      return redirect('/?signin=failed', { 'set-cookie': clear });
    }
    try {
      const tokens = await exchangeCode(code, flow.verifier);
      const user = await me(tokens.access);
      await upsertUser(user, sealTokens(tokens));
      return redirect('/app', { 'set-cookie': [clear, sessionCookie(user.id)] });
    } catch (err) {
      console.error('x callback', err);
      return redirect('/?signin=failed', { 'set-cookie': clear });
    }
  });

export const config: Config = { path: '/api/auth/x/callback' };
