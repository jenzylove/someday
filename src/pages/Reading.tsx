import { useEffect, useRef, useState } from 'react';
import { full, plural } from '../lib/format';
import type { Progress } from '../lib/types';

interface Step {
  id: string;
  title: string;
  live: (p: Progress | null) => string;
  quips: string[];
}

const STEPS: Step[] = [
  {
    id: 'bookmarks',
    title: 'Reading your bookmarks',
    live: (p) => (p && p.done > 0 ? `${plural(p.done, 'bookmark')} read` : 'Asking X for your pile'),
    quips: ['Some of these are older than your last haircut.', 'Scrolling so you do not have to.', 'Wow. You really saved that one.'],
  },
  {
    id: 'links',
    title: 'Knocking on every link',
    live: (p) => (p && p.total > 0 ? `Checking ${plural(p.total, 'link')}` : 'Finding the links inside'),
    quips: ['Seeing who still answers the door.', 'Some of these sites moved out.', 'Dead links get a quiet funeral.'],
  },
  {
    id: 'personas',
    title: 'Finding who you tried to become',
    live: (p) => (p && p.total > 0 ? `Reading ${plural(p.total, 'save')} for patterns` : 'Reading between the saves'),
    quips: ['Three versions of you are about to meet.', 'Every persona has to show its receipts.', 'No judgement. Mostly.'],
  },
  {
    id: 'posts',
    title: 'Reading what you made',
    live: (p) => (p && p.total > 0 ? `${full(p.done)} of ${plural(p.total, 'month')} of your posts read` : 'Counting your own posts and their views'),
    quips: ['Now the stuff you actually shipped.', 'Looking for your banger.', 'Lining this year up against last year.'],
  },
  {
    id: 'roast',
    title: 'Writing the true facts',
    live: () => 'Sharpening the punchlines',
    quips: ['True facts only. Gently.', 'Your bread recipes are being discussed.', 'Almost there. Get comfy.'],
  },
];

/** Smoothly walks a shown number toward the latest real count. */
function useTween(target: number): number {
  const [n, setN] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      const v = Math.round(a + (target - a) * (1 - Math.pow(1 - k, 3)));
      setN(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return n;
}

function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

export function Reading({ progress, handle }: { progress: Progress | null; handle?: string }) {
  const [since] = useState(() => Date.now());
  const now = useNow(1000);
  const at = Math.max(0, STEPS.findIndex((s) => s.id === progress?.step));
  const step = STEPS[at];
  const quip = step.quips[Math.floor((now - since) / 3600) % step.quips.length];
  const secs = Math.floor((now - since) / 1000);
  const shown = at === 0 || step.id === 'posts' ? (progress?.done ?? 0) : (progress?.total ?? 0);
  const count = useTween(shown);
  const frac = step.id === 'posts' && progress && progress.total > 0 ? progress.done / progress.total : 0.5;
  const pct = Math.round(((at + frac) / STEPS.length) * 100);
  const bookmarksRead = progress?.bookmarks && at > 0 ? progress.bookmarks.total : null;

  return (
    <main className="rd" aria-live="polite">
      <div className="rd-blob" aria-hidden="true" />
      <div className="rd-top mono">
        <span>{handle ? `@${handle}` : 'Your pile'}</span>
        <span>
          {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
        </span>
      </div>
      <h1>
        Opening
        <br />
        the <span className="serif">pile</span>
      </h1>

      <div className="rd-live">
        {shown > 0 ? (
          <b key={at}>{full(count)}</b>
        ) : (
          <b className="rd-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </b>
        )}
        <span>{step.live(progress)}</span>
      </div>
      <div className="rd-track" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </div>

      <ol className="rd-steps">
        {STEPS.map((s, n) => {
          const state = n < at ? 'done' : n === at ? 'now' : 'next';
          return (
            <li key={s.id} className={state} style={{ ['--i' as string]: n }}>
              <span className="mono rd-n">{state === 'done' ? '✓' : String(n + 1).padStart(2, '0')}</span>
              <span className="rd-t">{s.title}</span>
              {n === 0 && state === 'done' && bookmarksRead !== null && <span className="mono rd-got">{plural(bookmarksRead, 'bookmark')}</span>}
              {state === 'now' && (
                <span key={quip} className="rd-q serif">
                  {quip}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="rd-note">Most piles take about a minute. You can leave this page. We keep going and your story waits here.</p>
    </main>
  );
}
