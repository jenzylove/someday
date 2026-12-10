import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { THEMES, type ThemeId } from '../core/ai-parse';
import { Avatar } from '../components/Avatar';
import { Mark } from '../components/Logo';
import { PostCard } from '../components/PostCard';
import { ApiError, get, plain, post } from '../lib/api';
import { MONTHS, plural, short } from '../lib/format';
import { useReveal, useToast } from '../lib/hooks';
import type { Me } from '../lib/types';
import type { PageData } from '../../netlify/lib/page-data';
import './portfolio.css';

interface PageResponse {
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

export default function Portfolio() {
  const { handle = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<PageResponse | null>(null);
  const [state, setState] = useState<'loading' | 'missing' | 'building' | 'ready'>('loading');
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
    load();
    const c = params.get('claim');
    if (c && CLAIM[c]) {
      showToast(CLAIM[c]);
      params.delete('claim');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle]);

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

  return (
    <div ref={ref} className={`pf theme-${p.theme}`}>
      {data.isOwner && (
        <OwnerBar
          data={data}
          onPublish={publish}
          onTheme={(theme) => build({ theme })}
          onEdit={() => setEditing(true)}
          onCopyLink={() => copy(pageUrl, 'Link copied.')}
        />
      )}

      <header className="pf-hero">
        <div className="pf-who">
          <Avatar src={p.avatar} name={p.name ?? p.handle} size={84} />
          <div>
            <span className="pf-handle">@{p.handle}</span>
            <span className="pf-year">{p.year} portfolio</span>
          </div>
        </div>
        <h1 className="pf-name">
          {(p.name ?? p.handle).split(' ').map((w, i) => (
            <span key={i} style={{ animationDelay: `${i * 90}ms` }}>
              {w}{' '}
            </span>
          ))}
        </h1>
        {p.bio && (
          <p className="pf-bio">
            {p.bio}
            {data.isOwner && (
              <button className="pf-copy" onClick={() => copy(p.bio, 'Bio copied. Paste it on X.')}>
                Copy bio
              </button>
            )}
          </p>
        )}
        {p.intro && <p className="pf-intro">{p.intro}</p>}
        <div className="pf-marquee" aria-hidden="true">
          <div>
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i}>{p.lanes.length ? p.lanes.map((l) => l.name).join(' · ') : (p.name ?? p.handle)} · </span>
            ))}
          </div>
        </div>
      </header>

      {p.bangers.length > 0 && (
        <section className="pf-sec">
          <h2 className="reveal">Best posts of {p.year}</h2>
          <p className="pf-sub reveal">Ranked by likes, reposts, replies and views, as X reports them.</p>
          <div className="pf-bangers">
            {p.bangers.map((b, i) => (
              <div key={b.id} className="reveal" style={{ transitionDelay: `${(i % 3) * 70}ms` }}>
                <PostCard post={b} />
              </div>
            ))}
          </div>
        </section>
      )}

      {p.lanes.length > 0 && (
        <section className="pf-sec">
          <h2 className="reveal">What I post about</h2>
          <ol className="pf-lanes-list">
            {p.lanes.map((l, i) => (
              <li key={l.name} className="reveal">
                <span className="pf-lane-n">{String(i + 1).padStart(2, '0')}</span>
                <b>{l.name}</b>
                <span className="pf-lane-c">{plural(l.posts, 'post')}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {p.numbers && (
        <section className="pf-sec">
          <h2 className="reveal">{p.year} in numbers</h2>
          <div className="pf-numbers">
            <div className="reveal">
              <b>{short(p.numbers.posts)}</b>
              <span>posts</span>
            </div>
            <div className="reveal">
              <b>{short(p.numbers.likes)}</b>
              <span>likes</span>
            </div>
            {p.numbers.postsWithViews > 0 && (
              <div className="reveal">
                <b>{short(p.numbers.views)}</b>
                <span>views on {plural(p.numbers.postsWithViews, 'post')}</span>
              </div>
            )}
            {p.numbers.bestMonth && (
              <div className="reveal">
                <b>{MONTHS[p.numbers.bestMonth - 1].slice(0, 3)}</b>
                <span>busiest month</span>
              </div>
            )}
          </div>
        </section>
      )}

      {p.personas.length > 0 && (
        <section className="pf-sec">
          <h2 className="reveal">Heading into {p.year + 1}</h2>
          <ul className="pf-personas">
            {p.personas.map((x) => (
              <li key={x.name} className="reveal">
                <span className="pf-emoji">{x.emoji}</span>
                <b>{x.name}</b>
                <span className="pf-lane-c">from {plural(x.saves, 'save')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.readingList.length > 0 && (
        <section className="pf-sec">
          <h2 className="reveal">Reading list</h2>
          <ul className="pf-reading">
            {p.readingList.map((r) => (
              <li key={r.id} className="reveal">
                <a href={r.url ?? undefined} target="_blank" rel="noopener noreferrer">
                  {r.text.length > 140 ? `${r.text.slice(0, 140)}…` : r.text}
                </a>
                {r.authorHandle && <span>@{r.authorHandle}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="pf-foot">
        {!data.isOwner && (
          <a href="/api/auth/x/start" className="btn mark">
            Make yours
          </a>
        )}
        <p>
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
