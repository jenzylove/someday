import type { Config, Context } from '@netlify/edge-functions';

// Link previews for a published page. X and other apps read the meta tags without running the app,
// so the page's name and real numbers are written into the HTML here. Drafts keep the plain tags.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function short(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(n);
}

interface PageJson {
  page?: {
    year: number;
    handle: string;
    name: string | null;
    bio: string;
    personas: { name: string }[];
    numbers: { posts: number; views: number; postsWithViews: number } | null;
  };
  published?: boolean;
}

export default async (req: Request, context: Context) => {
  const res = await context.next();
  if (!(res.headers.get('content-type') ?? '').includes('text/html')) return res;
  const handle = new URL(req.url).pathname.split('/')[2] ?? '';
  if (!handle) return res;
  let data: PageJson | null = null;
  try {
    const r = await fetch(new URL(`/api/u/${encodeURIComponent(handle)}`, req.url), { headers: { accept: 'application/json' } });
    if (r.ok) data = (await r.json()) as PageJson;
  } catch {
    return res;
  }
  const p = data?.page;
  if (!p || !data?.published) return res;

  const who = p.name ?? `@${p.handle}`;
  const title = `${who}'s ${p.year} on X`;
  const bits: string[] = [];
  if (p.numbers && p.numbers.posts > 0) {
    bits.push(`${p.numbers.posts} posts${p.numbers.postsWithViews > 0 ? `, ${short(p.numbers.views)} views` : ''}.`);
  }
  if (p.bio) bits.push(p.bio);
  if (p.personas.length) bits.push(`Trying to become ${p.personas.slice(0, 3).map((x) => x.name).join(', ')}.`);
  const desc = bits.join(' ').slice(0, 280) || 'A year on X, in one page.';

  let html = await res.text();
  const set = (attr: 'property' | 'name', key: string, value: string) => {
    const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*" />`);
    const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
    html = re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
  };
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)} · Someday</title>`);
  set('property', 'og:title', title);
  set('property', 'og:description', desc);
  set('property', 'og:url', new URL(`/u/${p.handle}`, req.url).toString());
  set('name', 'twitter:title', title);
  set('name', 'twitter:description', desc);
  set('name', 'description', desc);
  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'public, max-age=300');
  return new Response(html, { status: res.status, headers });
};

export const config: Config = { path: '/u/*' };
