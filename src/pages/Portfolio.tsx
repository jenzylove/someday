import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { THEMES, type ThemeId } from '../core/ai-parse';
import { Mark } from '../components/Logo';
import { ApiError, get, plain, post } from '../lib/api';
import { full, MONTHS, plural, short } from '../lib/format';
import { Face, Line, Marquee, Odo, Shape, Words } from '../story/bits';
import { useReveal, useToast } from '../lib/hooks';
import type { Me } from '../lib/types';
import type { PageData } from '../../netlify/lib/page-data';
import './portfolio.css';

export interface PageResponse {
  page: PageData;
  published: boolean;
  isOwner: boolean;
  netlifySiteUrl: string | null;
}

const THEME_NAMES: Record<ThemeId, string> = {
  bold: 'Bold',
  editorial: 'Editorial',
  kinetic: 'Kinetic',
  warm: 'Warm',
  signal: 'Signal',
};

const CLAIM: Record<string, string> = {
  done: 'Your page is live on your own Netlify site.',
  failed: "Netlify didn't finish that. Try again in a minute.",
  unavailable: "Putting pages on Netlify isn't switched on here yet.",
};

export default function Portfolio({ preview }: { preview?: PageResponse } = {}) {
  const { handle = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<PageResponse | null>(preview ?? null);
  const [state, setState] = useState<'loading' | 'missing' | 'building' | 'ready'>(preview ? 'ready' : 'loading');
  const [editing, setEditing] = useState(false);
  const [toast, showToast] = useToast();
  const ref = useReveal<HTMLDivElement>();

  const load = async () => {
    try {
      const r = await get<PageResponse>(`/api/u/${encodeURIComponent(handle)}`);
      setData(r);
      setState('ready');
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        const me = await get<Me>('/api/me').catch(() => null);
        if (me?.user && me.user.handle.toLowerCase() === handle.toLowerCase()) return build();
        setState('missing');
      } else {
        showToast(plain(err));
        setState('missing');
      }
    }
  };

  const build = async (body: Record<string, unknown> = {}) => {
    setState((s) => (s === 'ready' ? s : 'building'));
    try {
      await post('/api/page', body);
      const r = await get<PageResponse>(`/api/u/${encodeURIComponent(handle)}`);
      setData(r);
      setState('ready');
    } catch (err) {
      showToast(plain(err));
      setState((s) => (s === 'building' ? 'missing' : s));
    }
  };

  useEffect(() => {
    if (preview) return setData(preview);
    load();
    const c = params.get('claim');
    if (c && CLAIM[c]) {
      showToast(CLAIM[c]);
      params.delete('claim');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, preview]);

  if (state === 'loading') return <div className="page-note" aria-busy="true" />;
  if (state === 'building')
    return (
      <main className="page-note">
        <Mark size={48} />
        <h1>
          Building your <span className="serif">page</span>
        </h1>
        <p>Ranking your posts by real numbers and writing a first bio for you to edit.</p>
      </main>
    );
  if (state === 'missing' || !data)
    return (
      <main className="page-note">
        <h1>
          No page <span className="serif">here</span>
        </h1>
        <p>@{handle} hasn't published a Someday page yet.</p>
        <a className="btn mark" href="/api/auth/x/start">
          Make yours
        </a>
      </main>
    );

  const p = data.page;
  const pageUrl = `${window.location.origin}/u/${p.handle}`;

  const publish = async (on: boolean) => {
    try {
      await post('/api/page/publish', { published: on });
      setData({ ...data, published: on });
      showToast(on ? 'Your page is live. Anyone with the link can see it.' : 'Your page is private again.');
    } catch (err) {
      showToast(plain(err));
    }
  };

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(done);
    } catch {
      showToast('Copy did not work here. Press and hold to copy instead.');
    }
  };

  const name = p.name ?? p.handle;
  const n = p.numbers;
  const [lead, ...rest] = p.bangers;
  const metric = (b: (typeof p.bangers)[number]) => (b.metrics.views !== null ? { n: short(b.metrics.views), k: 'views' } : { n: short(b.metrics.likes), k: 'likes' });

  return (
    <div ref={ref} className={`pf grain theme-${p.theme}`}>
      {data.isOwner && (
        <OwnerBar
          data={data}
          onPublish={publish}
          onTheme={(theme) => (preview ? setData({ ...data, page: { ...p, theme } }) : build({ theme }))}
          onEdit={() => setEditing(true)}
          onCopyLink={() => copy(pageUrl, 'Link copied.')}
        />
      )}

      <header className="pf-hero rv">
        <Shape kind={p.theme === 'signal' ? 'ring' : p.theme === 'kinetic' ? 'burst' : 'disc'} d={150} style={{ right: '-10vw', top: '2vw', width: 'min(36vw, 440px)' }} />
        <div className="pf-who">
          <Face src={p.avatar} name={name} className="pop" style={{ ['--d' as string]: '100ms' }} />
          <span className="pf-tag">
            @{p.handle} <i>·</i> {p.year} portfolio
          </span>
        </div>
        <h1 className="pf-name">
          <Words text={name} d={200} step={110} />
        </h1>
        {p.bio && (
          <p className="pf-bio rise" style={{ ['--d' as string]: '550ms' }}>
            {p.bio}
            {data.isOwner && (
              <button className="pf-copy" onClick={() => copy(p.bio, 'Bio copied. Paste it on X.')}>
                Copy bio
              </button>
            )}
          </p>
        )}
        {p.intro && (
          <p className="pf-intro rise" style={{ ['--d' as string]: '700ms' }}>
            {p.intro}
          </p>
        )}
      </header>

      {p.lanes.length > 0 && (
        <div className="pf-band rv">
          <Marquee text={p.lanes.map((l) => l.name).join(' ✦ ')} />
        </div>
      )}

      {n && (
        <section className="pf-sec pf-numbers rv">
          <p className="pf-kick">
            <Line>{p.year} in numbers</Line>
          </p>
          <p className="pf-sentence">
            <Line d={100}>
              I posted <b className="num">
                <Odo text={full(n.posts)} d={250} />
              </b>{' '}
              times
            </Line>
            {n.postsWithViews > 0 && (
              <Line d={220}>
                to <b className="num acc">
                  <Odo text={short(n.views)} d={400} />
                </b>{' '}
                views
              </Line>
            )}
            <Line d={340}>
              and <b className="num">
                <Odo text={short(n.likes)} d={550} />
              </b>{' '}
              likes.
            </Line>
            {n.bestMonth && (
              <Line d={460}>
                Busiest in <span className="serif">{MONTHS[n.bestMonth - 1]}.</span>
              </Line>
            )}
          </p>
          {n.postsWithViews > 0 && n.postsWithViews < n.posts && <p className="pf-fine">Views counted on {plural(n.postsWithViews, 'post')} where X reports them.</p>}
        </section>
      )}

      {lead && (
        <section className="pf-sec pf-wall rv">
          <p className="pf-kick">
            <Line>The bangers</Line>
          </p>
          <h2 className="pf-h">
            <Line d={100}>Best posts</Line>
            <Line d={200}>
              <span className="serif">of {p.year}.</span>
            </Line>
          </h2>
          <a className="pf-lead reveal" href={lead.url ?? undefined} target="_blank" rel="noopener noreferrer">
            <span className="pf-rank">#1</span>
            <span className="pf-big">
              {metric(lead).n} <i>{metric(lead).k}</i>
            </span>
            <p>{lead.text}</p>
            <span className="pf-meta">
              {short(lead.metrics.likes)} likes · {short(lead.metrics.reposts)} reposts · {short(lead.metrics.replies)} replies ·{' '}
              {new Date(lead.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
            </span>
          </a>
          {rest.length > 0 && (
            <div className="pf-grid">
              {rest.map((b, i) => (
                <a key={b.id} className="pf-post reveal" href={b.url ?? undefined} target="_blank" rel="noopener noreferrer" style={{ transitionDelay: `${(i % 3) * 80}ms` }}>
                  <span className="pf-rank">#{i + 2}</span>
                  <span className="pf-mid">
                    {metric(b).n} <i>{metric(b).k}</i>
                  </span>
                  <p>{b.text}</p>
                  <span className="pf-meta">
                    {short(b.metrics.likes)} likes · {short(b.metrics.reposts)} reposts
                  </span>
                </a>
              ))}
            </div>
          )}
          <p className="pf-fine">Ranked by likes, reposts, replies and views, as X reports them.</p>
        </section>
      )}

      {p.lanes.length > 0 && (
        <section className="pf-sec pf-lanes rv">
          <p className="pf-kick">
            <Line>What I post about</Line>
          </p>
          <ol>
            {p.lanes.map((l, i) => (
              <li key={l.name} className={i % 2 ? 'serif' : ''}>
                <Line d={100 + i * 120}>{l.name}</Line>
                <span className="pf-count rise" style={{ ['--d' as string]: `${300 + i * 120}ms` }}>
                  {plural(l.posts, 'post')}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {p.personas.length > 0 && (
        <section className="pf-sec pf-next rv">
          <p className="pf-kick">
            <Line>Heading into {p.year + 1}</Line>
          </p>
          <h2 className="pf-h">
            <Line d={100}>What I am</Line>
            <Line d={200}>
              <span className="serif">reading toward.</span>
            </Line>
          </h2>
          <ul>
            {p.personas.map((x, i) => (
              <li key={x.name} className="reveal" style={{ transitionDelay: `${i * 100}ms` }}>
                <span className="pf-emoji">{x.emoji}</span>
                <b className="serif">{x.name}</b>
                <span className="pf-count">from {plural(x.saves, 'save')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.readingList.length > 0 && (
        <section className="pf-sec pf-reading rv">
          <p className="pf-kick">
            <Line>Reading list</Line>
          </p>
          <ol>
            {p.readingList.map((r, i) => (
              <li key={r.id} className="reveal">
                <span className="pf-count">{String(i + 1).padStart(2, '0')}</span>
                <a href={r.url ?? undefined} target="_blank" rel="noopener noreferrer">
                  {r.text.length > 140 ? `${r.text.slice(0, 140)}…` : r.text}
                </a>
                {r.authorHandle && <span className="pf-count">@{r.authorHandle}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="pf-foot rv">
        <p className="pf-end">
          <Line>{name}</Line>
          <Line d={120}>
            <span className="serif">in {p.year}.</span>
          </Line>
        </p>
        {!data.isOwner && (
          <a href="/api/auth/x/start" className="btn pf-make">
            Make yours <span aria-hidden="true">→</span>
          </a>
        )}
        <p className="pf-fine">
          Numbers read from X. Made with{' '}
          <Link to="/">
            <b>Someday</b>
          </Link>
          .
        </p>
      </footer>

      {editing && (
        <EditWords
          page={p}
          onClose={() => setEditing(false)}
          onSave={async (body) => {
            await build(body);
            setEditing(false);
            showToast('Saved.');
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function OwnerBar({
  data,
  onPublish,
  onTheme,
  onEdit,
  onCopyLink,
}: {
  data: PageResponse;
  onPublish: (on: boolean) => void;
  onTheme: (t: ThemeId) => void;
  onEdit: () => void;
  onCopyLink: () => void;
}) {
  const shareText = `My ${data.page.year} on X, in one page.`;
  const url = `${window.location.origin}/u/${data.page.handle}`;
  return (
    <div className="owner">
      <div className="owner-row">
        <Link to="/app" className="owner-back">
          ← Story
        </Link>
        <span className={`owner-state ${data.published ? 'live' : ''}`}>{data.published ? 'Live' : 'Draft, only you can see it'}</span>
      </div>
      <div className="owner-themes" role="radiogroup" aria-label="Look">
        {THEMES.map((t) => (
          <button key={t} role="radio" aria-checked={data.page.theme === t} className={`chip chip-${t}`} onClick={() => onTheme(t)}>
            {THEME_NAMES[t]}
          </button>
        ))}
      </div>
      <div className="owner-actions">
        <button className="btn small" onClick={onEdit}>
          Edit words
        </button>
        {data.published ? (
          <>
            <button className="btn small mark" onClick={onCopyLink}>
              Share as my portfolio
            </button>
            <a className="btn small ghost" href={`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
              Post it on X
            </a>
            {data.netlifySiteUrl ? (
              <a className="btn small ghost" href={data.netlifySiteUrl} target="_blank" rel="noopener noreferrer">
                Your Netlify site
              </a>
            ) : (
              <a className="btn small ghost" href="/api/auth/netlify/start">
                Put it on my own Netlify site
              </a>
            )}
            <button className="btn small ghost" onClick={() => onPublish(false)}>
              Make private
            </button>
          </>
        ) : (
          <button className="btn small mark" onClick={() => onPublish(true)}>
            Publish
          </button>
        )}
      </div>
    </div>
  );
}

function EditWords({ page, onClose, onSave }: { page: PageData; onClose: () => void; onSave: (b: Record<string, unknown>) => Promise<void> }) {
  const [bio, setBio] = useState(page.bio);
  const [intro, setIntro] = useState(page.intro);
  const [saving, setSaving] = useState(false);
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Edit your words">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          await onSave({ bio, intro });
          setSaving(false);
        }}
      >
        <h2>Your words</h2>
        <label>
          Bio <span>{bio.length} of 160</span>
          <textarea value={bio} maxLength={160} rows={3} onChange={(e) => setBio(e.target.value)} />
        </label>
        <label>
          Intro <span>{intro.length} of 400</span>
          <textarea value={intro} maxLength={400} rows={6} onChange={(e) => setIntro(e.target.value)} />
        </label>
        <div className="sheet-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn mark" disabled={saving || !bio.trim()}>
            {saving ? 'Saving' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
