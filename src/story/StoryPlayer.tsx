import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { slides as slideList, type Story } from '../core/story';
import { full } from '../lib/format';
import { drawCard, shareOrDownload } from './shareCard';
import { accentOf, ENTER_MS, shareText, SlideView } from './Slides';
import './story.css';

interface Pos {
  i: number;
  prev: number | null;
  dir: 1 | -1;
  ox: string; // where the next slide blooms from
  oy: string;
}

const BEAT_MS = 700;

/**
 * The story, tapped through like an Instagram story. Nothing moves on its own:
 * a segment fills while a slide makes its entrance, then the slide waits for you.
 */
export function StoryPlayer({ story, onClose, start = 0, live = true, label }: { story: Story; onClose: () => void; start?: number; live?: boolean; label?: string }) {
  const list = useMemo(() => slideList(story), [story]);
  const [pos, setPos] = useState<Pos>({ i: Math.min(Math.max(0, start), list.length - 1), prev: null, dir: 1, ox: '50%', oy: '50%' });
  const [beat, setBeat] = useState(0);
  const [held, setHeld] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; t: number; hold: number } | null>(null);

  const { i } = pos;
  const slide = list[i];
  const beats = slide.kind === 'roast' ? Math.max(1, story.roast.length) : 1;

  const move = useCallback(
    (d: 1 | -1, ox = d > 0 ? '100%' : '0%', oy = '50%') => {
      setTouched(true);
      if (d > 0 && beat < beats - 1) return setBeat((b) => b + 1);
      if (d < 0 && beat > 0) return setBeat((b) => b - 1);
      const n = i + d;
      if (n < 0 || n >= list.length) return;
      setPos({ i: n, prev: i, dir: d, ox, oy });
      setBeat(d < 0 && list[n].kind === 'roast' ? Math.max(0, story.roast.length - 1) : 0);
      setNote(null);
    },
    [beat, beats, i, list, story.roast.length],
  );

  // let the old slide go once the new one has covered it
  useEffect(() => {
    if (pos.prev === null) return;
    const t = window.setTimeout(() => setPos((p) => ({ ...p, prev: null })), 750);
    return () => window.clearTimeout(t);
  }, [pos]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        move(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        move(-1);
      } else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = was;
    };
  }, [move, onClose]);

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('a,button')) return;
    const hold = window.setTimeout(() => setHeld(true), 180);
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), hold };
  };

  const onUp = (e: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    setHeld(false);
    if (!p) return;
    window.clearTimeout(p.hold);
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) return move(dx < 0 ? 1 : -1);
    if (Date.now() - p.t > 300) return; // that was a hold
    const r = stage.current?.getBoundingClientRect();
    if (!r) return;
    const rel = (e.clientX - r.left) / r.width;
    const ox = `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`;
    const oy = `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`;
    move(rel < 0.3 ? -1 : 1, ox, oy);
  };

  const onCancel = () => {
    if (press.current) window.clearTimeout(press.current.hold);
    press.current = null;
    setHeld(false);
  };

  const saveCard = async () => {
    const blob = await drawCard({
      kicker: `@${story.user.handle} · my ${story.year}, read from my saves`,
      big: full(story.saves.read),
      unit: 'saves',
      lines: story.personas.length ? story.personas.slice(0, 3).map((p) => `${p.emoji} ${p.name}`) : story.roast.slice(0, 2),
      footer: window.location.host,
    });
    if (!blob) return setNote("Your phone couldn't draw the card. Try Share on X instead.");
    const how = await shareOrDownload(blob, `someday-${story.user.handle}.png`, shareText(story));
    setNote(how === 'downloaded' ? 'Card saved. Add it to your post.' : null);
  };

  const replay = () => {
    setPos({ i: 0, prev: i, dir: 1, ox: '50%', oy: '50%' });
    setBeat(0);
    setNote(null);
  };

  const layers = pos.prev !== null ? [pos.prev, i] : [i];
  const accent = accentOf(slide);
  const tone = (n: number) => (n % 2 ? 'light' : 'dark');

  return (
    <div className={`story${held ? ' held' : ''}`} role="dialog" aria-modal="true" aria-label={`Your ${story.year} story`} style={{ ['--a' as string]: accent } as CSSProperties}>
      <div className="st-glow" aria-hidden="true" />
      <div className="st-bgword" aria-hidden="true">
        {story.year}
      </div>
      <div className="st-side st-brand" aria-hidden="true">
        <span className="st-logo">
          Some<span className="ser">day</span>
        </span>
        <span className="mono">
          @{story.user.handle} · {story.year}
        </span>
      </div>
      <button className="st-arrow prev" onClick={() => move(-1)} disabled={i === 0 && beat === 0} aria-label="Previous">
        ←
      </button>

      <div className="st-stage" ref={stage} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={onCancel} onPointerLeave={onCancel}>
        {layers.map((n) => {
          const cur = n === i;
          const cls = cur ? (pos.prev === null ? 'cur first' : `cur ${pos.dir > 0 ? 'fwd' : 'back'}`) : 'old';
          return (
            <div
              key={n}
              className={`st-layer ${cls}`}
              style={{ ['--ox' as string]: pos.ox, ['--oy' as string]: pos.oy, ['--a' as string]: accentOf(list[n]) } as CSSProperties}
              aria-hidden={!cur}
            >
              <div className={`sl ${tone(n)}`}>
                <SlideView story={story} slide={list[n]} beat={cur ? beat : 0} onSaveCard={saveCard} onReplay={replay} note={cur ? note : null} live={live} />
              </div>
            </div>
          );
        })}

        <div className="st-grain" aria-hidden="true" />

        {label && <p className={`st-label ${tone(i)}`}>{label}</p>}

        <div className={`st-bars ${tone(i)}`} aria-hidden="true">
          {list.map((s, n) => {
            const isRoast = s.kind === 'roast';
            const k = n < i ? 1 : n > i ? 0 : isRoast ? (beat + 1) / beats : null;
            return (
              <span key={n}>
                {k === null ? (
                  <i key={`f${i}`} className="fill run" style={{ ['--ms' as string]: `${ENTER_MS[s.kind]}ms` } as CSSProperties} />
                ) : (
                  <i className="fill" style={{ transform: `scaleX(${k})`, transitionDuration: isRoast && n === i ? `${BEAT_MS}ms` : '0ms' }} />
                )}
              </span>
            );
          })}
        </div>

        <button className={`st-close ${tone(i)}`} onClick={onClose} aria-label="Close the story">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </button>

        {i === 0 && !touched && (
          <p className="st-hint" style={{ ['--d' as string]: `${ENTER_MS.count}ms` } as CSSProperties}>
            <span className="tap-dot" />
            <span className="on-touch">Tap to continue</span>
            <span className="on-mouse">Click or press → to continue</span>
          </p>
        )}

        <p className="sr-only" aria-live="polite">
          Slide {i + 1} of {list.length}
        </p>
      </div>

      <button className="st-arrow next" onClick={() => move(1)} disabled={i === list.length - 1 && beat >= beats - 1} aria-label="Next">
        →
      </button>
      <div className="st-side st-keys mono" aria-hidden="true">
        <span>
          {String(i + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}
        </span>
        <span>← → to move · hold to pause · esc to close</span>
      </div>
    </div>
  );
}
