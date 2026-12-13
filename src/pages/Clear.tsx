import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { preview } from '../core/story';
import type { Post, SaveState } from '../core/types';
import { Header } from '../components/Header';
import { PostCard } from '../components/PostCard';
import { get, plain, post } from '../lib/api';
import { full } from '../lib/format';
import { useToast } from '../lib/hooks';
import { drawCard, shareOrDownload, xIntent } from '../story/shareCard';
import './clear.css';

export type Card = Post & { summary: string | null };
type Action = 'got_it' | 'kept' | 'let_go';
export type Counts = Record<SaveState, number>;

const LABEL: Record<Action, string> = { got_it: 'Got it', kept: 'Kept for 2027', let_go: 'Let go' };

export default function Clear({ demo }: { demo?: { cards: Card[]; counts: Counts } } = {}) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [out, setOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<Action | null>(null);
  const [last, setLast] = useState<{ card: Card; action: Action } | null>(null);
  const [drag, setDrag] = useState({ x: 0, y: 0, on: false });
  const start = useRef({ x: 0, y: 0 });
  const [toast, showToast] = useToast();

  const load = useCallback(async () => {
    if (demo) {
      setCounts((c) => c ?? demo.counts);
      setCards((c) => c ?? demo.cards);
      return;
    }
    try {
      const r = await get<{ cards: Card[]; counts: Counts }>('/api/pile');
      setCounts(r.counts);
      setCards((prev) => {
        const have = new Set((prev ?? []).map((c) => c.id));
        return [...(prev ?? []), ...r.cards.filter((c) => !have.has(c.id))];
      });
    } catch (err) {
      if ((err as { status?: number }).status === 401) setOut(true);
      else showToast(plain(err));
      setCards((c) => c ?? []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const top = cards?.[0];

  const act = useCallback(
    async (action: Action) => {
      if (!top || busy) return;
      setBusy(true);
      setDrag((d) => ({ ...d, on: false }));
      setLeaving(action);
      await new Promise((r) => setTimeout(r, 260));
      setCards((c) => (c ?? []).slice(1));
      setLeaving(null);
      setDrag({ x: 0, y: 0, on: false });
      try {
        const r = demo
          ? { counts: { ...counts!, pile: counts!.pile - 1, [action]: counts![action] + 1 } }
          : await post<{ counts: Counts }>(`/api/pile/${top.id}`, { action });
        setCounts(r.counts);
        setLast(action === 'let_go' ? null : { card: top, action });
        if ((cards?.length ?? 0) <= 3) load();
      } catch (err) {
        setCards((c) => [top, ...(c ?? [])]);
        showToast(plain(err));
      } finally {
        setBusy(false);
      }
    },
    [top, busy, cards, load, showToast, demo, counts],
  );

  const undo = useCallback(async () => {
    if (!last || busy) return;
    setBusy(true);
    try {
      const r = await post<{ counts: Counts }>(`/api/pile/${last.card.id}`, { action: 'undo' });
      setCounts(r.counts);
      setCards((c) => [last.card, ...(c ?? [])]);
      setLast(null);
    } catch (err) {
      showToast(plain(err));
    } finally {
      setBusy(false);
    }
  }, [last, busy, showToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowright' || k === 'g') act('got_it');
      else if (k === 'arrowup' || k === 'k') act('kept');
      else if (k === 'l') act('let_go');
      else if (k === 'u' || k === 'backspace') undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, undo]);

  // Touch: swipe right for Got it, swipe up for Keep. Let go is a button only, because it changes X.
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('a,button')) return;
    start.current = { x: e.clientX, y: e.clientY };
    setDrag({ x: 0, y: 0, on: true });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.on) return;
    setDrag({ x: e.clientX - start.current.x, y: Math.min(0, e.clientY - start.current.y), on: true });
  };
  const onUp = () => {
    if (!drag.on) return;
    if (drag.x > 110) act('got_it');
    else if (drag.y < -110) act('kept');
    else setDrag({ x: 0, y: 0, on: false });
  };

  if (out)
    return (
      <>
        <Header />
        <main className="page-note">
          <h1>
            Sign in to <span className="serif">clear</span>
          </h1>
          <p>Your pile lives in your X account, so sign in first.</p>
          <a className="btn mark" href="/api/auth/x/start">
            Sign in with X
          </a>
        </main>
      </>
    );

  const total = counts ? counts.pile + counts.got_it + counts.kept + counts.let_go : 0;
  const done = counts ? total - counts.pile : 0;
  const empty = cards !== null && cards.length === 0 && counts?.pile === 0;
  const hint = drag.x > 60 ? 'got_it' : drag.y < -60 ? 'kept' : null;

  return (
    <div className="clear">
      <Header
        right={
          <Link to="/app" className="top-link">
            Your story
          </Link>
        }
      />
      <main className="cl-main">
        <div className="cl-count" aria-live="polite">
          <p className="kick">Clear your pile</p>
          <div className="cl-num">
            <b key={counts?.pile}>{counts ? full(counts.pile) : '…'}</b>
            <span className="serif">left</span>
            <span className="kick cl-done">{full(done)} cleared</span>
          </div>
          <div className="cl-meter" style={{ ['--k' as string]: total ? done / total : 0 }} />
        </div>

        {cards === null && <div className="cl-card ghost-card" aria-busy="true" />}

        {empty && counts && <Cleared counts={counts} total={total} />}

        {!empty && cards !== null && cards.length === 0 && (
          <div className="page-note">
            <p>Loading the next few…</p>
          </div>
        )}

        {top && (
          <div className="cl-stack">
            {cards!.slice(1, 3).map((c, n) => (
              <div key={c.id} className="cl-card under" style={{ ['--n' as string]: n + 1 }} aria-hidden="true" />
            ))}
            <article
              key={top.id}
              className={`cl-card ${leaving ? `leave-${leaving}` : ''} ${drag.on ? 'dragging' : ''}`}
              style={drag.on ? { transform: `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)` } : undefined}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              {hint && <span className={`cl-stamp ${hint}`}>{LABEL[hint]}</span>}
              {top.summary && (
                <div className="cl-summary">
                  <span className="mono">In two lines</span>
                  <p>{top.summary}</p>
                </div>
              )}
              <PostCard post={preview(top)} numbers={false} clamp={top.summary ? 6 : 10} />
              <p className="cl-date mono">
                Posted {new Date(top.createdAt).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </article>
          </div>
        )}

        {top && (
          <div className="cl-actions">
            <button className="act let" onClick={() => act('let_go')} disabled={busy}>
              <span>Let go</span>
              <small>removes it on X</small>
            </button>
            <button className="act keep" onClick={() => act('kept')} disabled={busy}>
              <span>Keep for 2027</span>
              <small>goes on your reading list</small>
            </button>
            <button className="act got" onClick={() => act('got_it')} disabled={busy}>
              <span>Got it</span>
              <small>done with this one</small>
            </button>
          </div>
        )}

        <div className="cl-foot">
          {last && (
            <button className="btn ghost small" onClick={undo} disabled={busy}>
              Undo {LABEL[last.action].toLowerCase()}
            </button>
          )}
          <p className="mono cl-keys">
            Keys: → got it · ↑ keep · L let go · U undo
          </p>
        </div>
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Cleared({ counts, total }: { counts: Counts; total: number }) {
  const [note, setNote] = useState<string | null>(null);
  const text = `Cleared ${full(total)} to ${full(counts.kept)}. My 2027 portfolio is live.`;
  const save = async () => {
    const blob = await drawCard({
      kicker: 'My bookmark pile',
      big: `${full(total)} → ${full(counts.kept)}`,
      lines: [`${full(counts.got_it)} read. ${full(counts.let_go)} let go. ${full(counts.kept)} kept for 2027.`],
      footer: `Make yours at ${window.location.host}`,
    });
    if (!blob) return setNote("Your phone couldn't draw the card.");
    const how = await shareOrDownload(blob, 'someday-cleared.png', text);
    if (how === 'downloaded') setNote('Card saved. Add it to your post.');
  };
  return (
    <section className="cleared">
      <p className="mono">All clear</p>
      <h1>
        {full(total)} <span className="serif">to</span> {full(counts.kept)}
      </h1>
      <p>
        {full(counts.got_it)} read, {full(counts.let_go)} let go, {full(counts.kept)} kept for 2027.
      </p>
      <div className="cleared-actions">
        <Link to="/app" className="btn mark">
          Build your portfolio
        </Link>
        <button className="btn ghost" onClick={save}>
          Save the card
        </button>
        <a className="btn ghost" href={xIntent(text, window.location.origin)} target="_blank" rel="noopener noreferrer">
          Share on X
        </a>
      </div>
      {note && <p className="mono">{note}</p>}
    </section>
  );
}
