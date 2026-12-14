import { createHash } from 'node:crypto';
import { env } from './env';

// Netlify OAuth and the sites API, used only for "Put it on my own Netlify site".
const API = 'https://api.netlify.com/api/v1';

export function netlifyCallbackUrl(): string {
  return `${env.siteUrl}/api/auth/netlify/callback`;
}

export function netlifyAuthorizeUrl(state: string): string {
  const u = new URL('https://app.netlify.com/authorize');
  u.search = new URLSearchParams({
    response_type: 'code',
    client_id: env.netlifyClientId,
    redirect_uri: netlifyCallbackUrl(),
    state,
  }).toString();
  return u.toString();
}

export async function netlifyToken(code: string): Promise<string> {
  const res = await fetch('https://api.netlify.com/oauth/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: env.netlifyClientId,
      client_secret: env.netlifyClientSecret,
      redirect_uri: netlifyCallbackUrl(),
    }),
  });
  if (!res.ok) throw new Error(`netlify token ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

async function call<T>(token: string, path: string, init: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, ...init.headers } });
  if (!res.ok) throw new Error(`netlify ${path} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

/** Create a new site in the user's own account and deploy one HTML file to it. Returns the live URL. */
export async function deployToNewSite(token: string, html: string): Promise<string> {
  const site = await call<{ id: string; ssl_url?: string; url: string }>(token, '/sites', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  // Some teams lock every new site behind a Netlify login. The page is meant to be public, so open the live site
  // (previews stay protected). Best effort: if the team does not allow it, the site still deploys.
  await call(token, `/sites/${site.id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sso_login_context: 'non_production' }),
  }).catch((err) => console.error('open site', err));
  const sha = createHash('sha1').update(html).digest('hex');
  const deploy = await call<{ id: string; required?: string[] }>(token, `/sites/${site.id}/deploys`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ files: { '/index.html': sha } }),
  });
  if (deploy.required?.includes(sha)) {
    await call(token, `/deploys/${deploy.id}/files/index.html`, {
      method: 'PUT',
      headers: { 'content-type': 'application/octet-stream' },
      body: html,
    });
  }
  return site.ssl_url ?? site.url;
}
