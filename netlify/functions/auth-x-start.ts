import type { Config } from '@netlify/functions';
import { pkceChallenge, randomToken } from '../lib/crypto';
import { env } from '../lib/env';
import { redirect, safely } from '../lib/http';
import { flowCookie } from '../lib/session';
import { canSpend } from '../lib/spend';
import { authorizeUrl } from '../lib/x-api';

// Starts Sign in with X (OAuth 2.0 with PKCE).
export default async () =>
  safely(async () => {
    const estimate = env.maxBookmarks * env.prices.xReadPerPost;
    if (!(await canSpend(estimate))) return redirect('/?full=1');
    const state = randomToken(16);
    const verifier = randomToken(48);
    return redirect(authorizeUrl(state, pkceChallenge(verifier)), {
      'set-cookie': flowCookie('sd_x_flow', { state, verifier }),
    });
  });

export const config: Config = { path: '/api/auth/x/start' };
