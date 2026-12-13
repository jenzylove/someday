import type { PageData } from './page-data';

// The page a user claims onto their own Netlify site: one self contained HTML file, no scripts.

const esc = (s: string | null | undefined) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const fmt = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const THEMES: Record<string, { bg: string; ink: string; accent: string; soft: string; font: string }> = {
  bold: { bg: '#0d0d0d', ink: '#f2eee6', accent: '#c8ff2e', soft: '#1a1a1a', font: "'Bricolage Grotesque', system-ui, sans-serif" },
  editorial: { bg: '#f2eee6', ink: '#0d0d0d', accent: '#7c4dff', soft: '#e4ddd0', font: "'Instrument Serif', Georgia, serif" },
  kinetic: { bg: '#0d0d0d', ink: '#f2eee6', accent: '#ff4f9a', soft: '#1a1a1a', font: "'Bricolage Grotesque', system-ui, sans-serif" },
  warm: { bg: '#f2eee6', ink: '#0d0d0d', accent: '#12a874', soft: '#e4ddd0', font: "'Instrument Serif', Georgia, serif" },
  signal: { bg: '#0d0d0d', ink: '#f2eee6', accent: '#4d6bff', soft: '#1a1a1a', font: "'Bricolage Grotesque', system-ui, sans-serif" },
};

export function renderStaticPage(d: PageData, someday: string): string {
  const t = THEMES[d.theme] ?? THEMES.signal;
  const bangers = d.bangers
    .map(
      (p) => `<a class="post" href="${esc(p.url)}" rel="noopener">
  <p>${esc(p.text)}</p>
  <span>${fmt(p.metrics.likes)} likes · ${fmt(p.metrics.reposts)} reposts${p.metrics.views !== null ? ` · ${fmt(p.metrics.views)} views` : ''}</span>
</a>`,
    )
    .join('\n');
  const lanes = d.lanes.map((l) => `<li><b>${esc(l.name)}</b><span>${l.posts} posts</span></li>`).join('');
  const personas = d.personas.map((p) => `<li>${esc(p.emoji)} ${esc(p.name)}</li>`).join('');
  const reading = d.readingList.map((p) => `<li><a href="${esc(p.url)}" rel="noopener">${esc(p.text.slice(0, 120))}</a> <span>@${esc(p.authorHandle)}</span></li>`).join('');
  const n = d.numbers;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(d.name ?? d.handle)} · ${d.year}</title>
<meta name="description" content="${esc(d.bio)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;700;800&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;background:${t.bg};color:${t.ink};font:16px/1.55 system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:56px 22px 80px}h1,h2{font-family:${t.font};line-height:1.05;margin:0}
h1{font-size:clamp(44px,9vw,84px)}h2{font-size:28px;margin:56px 0 18px}.bio{font-size:20px;margin:18px 0 8px}
.intro{opacity:.8}.head{display:flex;gap:16px;align-items:center;margin-bottom:22px}.head img{width:64px;height:64px;border-radius:50%}
.handle{color:${t.accent};font-weight:700}.post{display:block;color:inherit;text-decoration:none;background:${t.soft};border-radius:18px;padding:18px 20px;margin:12px 0}
.post p{margin:0 0 10px;white-space:pre-wrap}.post span,li span{opacity:.65;font-size:14px}ul{list-style:none;padding:0}
li{padding:10px 0;border-bottom:1px solid ${t.soft};display:flex;justify-content:space-between;gap:12px}li a{color:inherit}
.nums{display:flex;flex-direction:column}.nums div{border-top:1px solid ${t.ink}22;padding:14px 0;font-size:15px;opacity:.85}
.nums b{display:block;font-family:'Bricolage Grotesque',system-ui,sans-serif;font-weight:800;letter-spacing:-.04em;font-size:clamp(48px,12vw,88px);line-height:.95;color:${t.ink}}.nums div:first-child b{color:${t.accent}}footer{margin-top:64px;opacity:.6;font-size:14px}footer a{color:inherit}
</style></head><body><main>
<div class="head">${d.avatar ? `<img src="${esc(d.avatar)}" alt="">` : ''}<div><div class="handle">@${esc(d.handle)}</div><div>${d.year} portfolio</div></div></div>
<h1>${esc(d.name ?? d.handle)}</h1>
<p class="bio">${esc(d.bio)}</p><p class="intro">${esc(d.intro)}</p>
${bangers ? `<h2>Best posts of ${d.year}</h2>${bangers}` : ''}
${lanes ? `<h2>What I post about</h2><ul>${lanes}</ul>` : ''}
${n ? `<h2>${d.year} in numbers</h2><div class="nums"><div><b>${fmt(n.posts)}</b>posts</div><div><b>${fmt(n.likes)}</b>likes</div>${n.postsWithViews ? `<div><b>${fmt(n.views)}</b>views on ${n.postsWithViews} posts</div>` : ''}${n.bestMonth ? `<div><b>${MONTHS[n.bestMonth - 1]}</b>busiest month</div>` : ''}</div>` : ''}
${personas ? `<h2>Heading into ${d.year + 1}</h2><ul>${personas}</ul>` : ''}
${reading ? `<h2>Reading list</h2><ul>${reading}</ul>` : ''}
<footer>Numbers read from X. Made with <a href="${esc(someday)}">Someday</a>.</footer>
</main></body></html>`;
}
