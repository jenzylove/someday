import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Story } from '../core/story';
import { Avatar } from '../components/Avatar';
import { Header } from '../components/Header';
import { get, plain, post } from '../lib/api';
import { full, plural } from '../lib/format';
import { useToast } from '../lib/hooks';
import type { Me, Progress } from '../lib/types';
import { StoryPlayer } from '../story/StoryPlayer';
import './app.css';

type View = 'loading' | 'out' | 'reading' | 'failed' | 'home';

const STEPS: { id: string; label: (p: Progress) => string }[] = [
  { id: 'bookmarks', label: (p) => (p.total ? `Read ${full(p.done)} of ${full(p.total)} bookmarks` : 'Reading your bookmarks') },
  { id: 'links', label: (p) => (p.step === 'links' && p.total ? `Checking ${plural(p.total, 'link')}` : 'Checking the links inside them') },
  { id: 'personas', label: () => 'Finding who you tried to become' },
  { id: 'posts', label: () => 'Reading your own posts' },
  { id: 'roast', label: () => 'Writing the true facts' },
];

function startRead(mode: 'full' | 'refresh') {
  return fetch(`/.netlify/functions/read-background${mode === 'refresh' ? '?mode=refresh' : ''}`, {
    method: 'POST',
    credentials: 'same-origin',
  });
}

export default function AppPage() {
  const nav = useNavigate();
  const [view, setView] = useState<View>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [story, setStory] = useState<Story | null>(null);
  const [playing, setPlaying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, showToast] = useToast();
  const poll = useRef(0);

  const loadStory = useCallback(async (play: boolean) => {
    try {
      const { story } = await get<{ story: Story }>('/api/story');
      setStory(story);
      setView('home');
      if (play) setPlaying(true);
    } catch (err) {
      showToast(plain(err));
      setView('failed');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const watch = useCallback(() => {
    window.clearTimeout(poll.current);
    setView('reading');
    const tick = async () => {
      try {
        const { progress } = await get<{ progress: Progress | null }>('/api/progress');
        setProgress(progress);
        if (progress?.step === 'done') return loadStory(true);
        if (progress?.step === 'error') return setView('failed');
      } catch {
        // keep polling through a blip
      }
      poll.current = window.setTimeout(tick, 1500);
    };
    poll.current = window.setTimeout(tick, 600);
  }, [loadStory]);

  useEffect(() => {
    get<Me>('/api/me')
      .then(async (m) => {
        setMe(m);
        if (!m.user) return setView('out');
        const p = m.progress;
        if (p?.step === 'done') return loadStory(false);
        const stale = p && Date.now() - new Date(p.updated_at).getTime() > 3 * 60_000;
        if (!p || p.step === 'error' || stale) await startRead('full');
        setProgress(p ?? null);
        watch();
      })
      .catch((err) => {
        showToast(plain(err));
        setView('failed');
      });
    return () => window.clearTimeout(poll.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = async () => {
    setProgress(null);
    await startRead('full');
    watch();
  };

  const refresh = async () => {
    setProgress(null);
    await startRead('refresh');
    watch();
  };

  const signOut = async () => {
    await post('/api/auth/logout').catch(() => null);
    nav('/');
  };

  const deleteAll = async () => {
    try {
      await post('/api/delete-me');
      nav('/');
    } catch (err) {
      showToast(plain(err));
    }
  };

  if (view === 'loading') return <div className="page-note" aria-busy="true" />;

  if (view === 'out')
    return (
      <>
        <Header />
        <main className="page-note">
          <h1>
            Sign in to <span className="serif">see it</span>
          </h1>
          <p>Your story is built from your own bookmarks, so we need you to sign in with X first.</p>
          <a className="btn mark" href="/api/auth/x/start">
            Sign in with X
          </a>
        </main>
      </>
    );

  const user = me?.user;
  const counts = me?.pile;

  return (
    <div className="appw">
      <Header
        right={
          user && (
            <button className="me-chip" onClick={signOut} title="Sign out">
              <Avatar src={user.avatar} name={user.name ?? user.handle} size={30} />
              <span>Sign out</span>
            </button>
          )
        }
      />

      {view === 'reading' && (
        <main className="reading">
          <p className="mono r-eyebrow">Reading</p>
          <h1>
            Opening the <span className="serif">pile</span>
          </h1>
          <ol className="r-steps">
            {STEPS.map((s, n) => {
              const at = STEPS.findIndex((x) => x.id === progress?.step);
              const state = progress ? (n < at ? 'done' : n === at ? 'now' : 'next') : n === 0 ? 'now' : 'next';
              return (
                <li key={s.id} className={state}>
                  <i aria-hidden="true" />
                  <span>{progress ? s.label(progress) : s.label({ step: 'bookmarks', done: 0, total: 0, error: null, updated_at: '' })}</span>
                  {state === 'now' && s.id === 'bookmarks' && progress && progress.total > 0 && (
                    <b className="r-meter" style={{ ['--k' as string]: progress.done / progress.total }} />
                  )}
                </li>
              );
            })}
          </ol>
          <p className="r-note">Most piles take about a minute. You can leave this page; we keep going.</p>
        </main>
      )}

      {view === 'failed' && (
        <main className="page-note">
          <h1>
            That <span className="serif">stalled</span>
          </h1>
          <p>{progress?.error ?? "We couldn't finish reading your pile."}</p>
          <button className="btn mark" onClick={retry}>
            Try again
          </button>
        </main>
      )}

      {view === 'home' && story && (
        <main className="home">
          <section className="home-hero">
            <p className="mono">{story.year} · @{story.user.handle}</p>
            <h1>
              Your story is <span className="serif">ready</span>
            </h1>
            <button className="btn mark big-play" onClick={() => setPlaying(true)}>
              ▶ Play your story
            </button>
          </section>

          <section className="home-grid">
            <Link to="/clear" className="tile tile-clear">
              <span className="mono">Clear your pile</span>
              <b>{counts ? full(counts.pile) : '...'}</b>
              <span>{counts?.pile === 0 ? 'All clear. Nicely done.' : 'saves left to look at'}</span>
            </Link>
            <Link to={`/u/${story.user.handle}`} className="tile tile-page">
              <span className="mono">Your portfolio</span>
              <b>{me?.page?.published ? 'Live' : me?.page ? 'Draft' : 'Build it'}</b>
              <span>Your best posts by real numbers, on a page you can send anywhere.</span>
            </Link>
            <Link to="/board" className="tile tile-board">
              <span className="mono">The board</span>
              <b>Everyone</b>
              <span>The accounts and personas the internet saved most this year.</span>
            </Link>
          </section>

          <section className="home-small">
            <button className="btn ghost small" onClick={refresh}>
              Read my new saves
            </button>
            {confirmDelete ? (
              <span className="confirm">
                This removes your story, pile and page from Someday. Your X account is untouched.
                <button className="btn small danger" onClick={deleteAll}>
                  Delete everything
                </button>
                <button className="btn ghost small" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </button>
              </span>
            ) : (
              <button className="btn ghost small" onClick={() => setConfirmDelete(true)}>
                Delete my data
              </button>
            )}
          </section>
        </main>
      )}

      {playing && story && <StoryPlayer story={story} onClose={() => setPlaying(false)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
