import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { slides as slideList, type Story } from '../core/story';
import { full } from '../lib/format';
import { drawCard, shareOrDownload, xIntent } from './shareCard';
import { SlideView } from './Slides';
import './story.css';

const AUTO_MS = 7000;
const TONES = ['t1', 't2', 't3', 't4'];

export function StoryPlayer({ story, onClose }: { story: Story; onClose: () => void }) {
  const list = useMemo(() => slideList(story), [story]);
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const downAt = useRef(0);
  const last = i === list.length - 1;

  const go = useCallback((d: number) => setI((n) => Math.min(list.length - 1, Math.max(0, n + d))), [list.length]);

  useEffect(() => {
    if (held || last) return;
    const t = window.setTimeout(() => go(1), AUTO_MS);
    return () => window.clearTimeout(t);
  }, [i, held, last, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        go(1);
      } else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [go, onClose]);

  const onTap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (Date.now() - downAt.current > 350) return; // that was a hold, not a tap
    if ((e.target as HTMLElement).closest('a,button')) return;
    const x = e.clientX / window.innerWidth;
    go(x < 0.3 ? -1 : 1);
  };

  const shareText = `My bookmarks know who I wanted to become in ${story.year}.`;
  const site = window.location.origin;

  const saveCard = async () => {
    const lines = story.roast.length
      ? story.roast.slice(0, 2)
      : story.personas.slice(0, 3).map((p) => `${p.emoji} ${p.name}`);
    const blob = await drawCard({
      kicker: `My ${story.year}, read from my bookmarks`,
      big: `${full(story.saves.thisYear)} saves`,
      lines,
      footer: `Make yours at ${window.location.host}`,
    });
    if (!blob) return setNote("Your phone couldn't draw the card. Try the Share on X button instead.");
    const how = await shareOrDownload(blob, `someday-${story.user.handle}.png`, shareText);
    setNote(how === 'downloaded' ? 'Card saved. Add it to your post.' : null);
  };

  const share = (
    <>
      <p className="sl-kicker">That was your {story.year}</p>
      <p className="sl-big sm">
        Now <span className="serif">clear</span> the pile.
      </p>
      <div className="sl-actions">
        <Link to="/clear" className="btn mark">
          Clear your pile
        </Link>
        <button className="btn ghost-dark" onClick={saveCard}>
          Save the card
        </button>
        <a className="btn ghost-dark" href={xIntent(shareText, site)} target="_blank" rel="noopener noreferrer">
          Share on X
        </a>
        <button className="btn ghost-dark" onClick={onClose}>
          Done
        </button>
      </div>
      {note && <p className="sl-note">{note}</p>}
    </>
  );

  const slide = list[i];
  return (
    <div
      className={`story ${TONES[i % TONES.length]}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Your ${story.year} story, ${i + 1} of ${list.length}`}
      onPointerDown={() => {
        downAt.current = Date.now();
        setHeld(true);
      }}
      onPointerUp={(e) => {
        setHeld(false);
        onTap(e);
      }}
      onPointerCancel={() => setHeld(false)}
    >
      <div className="st-bars">
        {list.map((_, n) => (
          <span key={n} className={n < i ? 'done' : n === i ? `now${held ? ' paused' : ''}${last ? ' still' : ''}` : ''} style={{ ['--ms' as string]: `${AUTO_MS}ms` }} />
        ))}
      </div>
      <button className="st-close" onClick={onClose} aria-label="Close the story">
        ✕
      </button>
      <div className="st-stage" key={i} aria-live="polite">
        <SlideView slide={slide} story={story} share={share} />
      </div>
      <div className="st-nav">
        <button onClick={() => go(-1)} disabled={i === 0} aria-label="Previous">
          ←
        </button>
        <button onClick={() => go(1)} disabled={last} aria-label="Next">
          →
        </button>
      </div>
    </div>
  );
}
