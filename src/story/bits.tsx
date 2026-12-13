// Small motion pieces the story slides are built from. Pure CSS animations,
// timed with a --d delay, so holding the screen pauses all of them at once.
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { PostPreview } from '../core/story';
import './motion.css';

export const at = (ms: number, more?: CSSProperties): CSSProperties => ({ ['--d' as string]: `${ms}ms`, ...more });

/** A line that slides up from behind a mask. */
export function Line({ children, d = 0, className = '' }: { children: ReactNode; d?: number; className?: string }) {
  return (
    <span className={`ln ${className}`}>
      <span className="ln-i" style={at(d)}>
        {children}
      </span>
    </span>
  );
}

/** Words that rise one after another, for lines that land like a punchline. */
export function Words({ text, d = 0, step = 55 }: { text: string; d?: number; step?: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          <span className="w">
            <span className="w-i" style={at(d + i * step)}>
              {w}
            </span>
          </span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
  );
}

/** Odometer: every digit rolls into place, the rest of the text stays still. */
export function Odo({ text, d = 0 }: { text: string; d?: number }) {
  const chars = [...text];
  let digit = 0;
  return (
    <span className="odo" aria-label={text}>
      {chars.map((ch, i) => {
        if (!/\d/.test(ch)) {
          return (
            <span key={i} className="odo-x" aria-hidden="true">
              {ch}
            </span>
          );
        }
        const k = digit++;
        return (
          <span key={i} className="odo-c" aria-hidden="true">
            <span className="odo-w">{ch}</span>
            <span className="odo-s" style={at(d + k * 70, { ['--n' as string]: 10 + Number(ch) })}>
              {'01234567890123456789'.split('').map((x, j) => (
                <span key={j}>{x}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Keeps a big word on one line: shrinks the font until it fits the width it has. */
export function Fit({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const run = () => {
      el.style.fontSize = '';
      const room = box.clientWidth;
      const w = el.offsetWidth;
      if (w > room && w > 0) el.style.fontSize = `${(parseFloat(getComputedStyle(el).fontSize) * room * 0.97) / w}px`;
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(box);
    document.fonts?.ready.then(run).catch(() => null);
    return () => ro.disconnect();
  }, [children]);
  return (
    <span ref={ref} className={`fit ${className}`}>
      {children}
    </span>
  );
}

/** A band of repeating text that runs across the slide. */
export function Marquee({ text, d = 0, className = '', style }: { text: string; d?: number; className?: string; style?: CSSProperties }) {
  const run = Array.from({ length: 6 }, (_, i) => (
    <span key={i}>
      {text}
      <b>✦</b>
    </span>
  ));
  return (
    <div className={`mq ${className}`} style={{ ...at(d), ...style }} aria-hidden="true">
      <div className="mq-in">
        <div className="mq-t">{run}</div>
        <div className="mq-t">{run}</div>
      </div>
    </div>
  );
}

type ShapeKind = 'disc' | 'ring' | 'burst' | 'half' | 'pill';

/** A flat shape in the slide's accent, drifting slowly behind the words. */
export function Shape({ kind, d = 0, style }: { kind: ShapeKind; d?: number; style?: CSSProperties }) {
  return (
    <div className={`shape sh-${kind}`} style={{ ...at(d), ...style }} aria-hidden="true">
      <div className="sh-drift">
        {kind === 'burst' ? (
          <svg viewBox="0 0 100 100">
            <path d={burst(14, 50, 37)} />
          </svg>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}

function burst(points: number, outer: number, inner: number): string {
  const out: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / points - Math.PI / 2;
    out.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${out.join('L')}Z`;
}

/** A face: the real avatar when X gave one, else a bold initial. */
export function Face({ src, name, className = '', style }: { src: string | null | undefined; name: string; className?: string; style?: CSSProperties }) {
  const letter = (name.replace(/^@/, '').trim()[0] ?? '?').toUpperCase();
  return (
    <span className={`face ${className}`} style={style} aria-hidden="true">
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : <i>{letter}</i>}
    </span>
  );
}

/** A post shown as a small card. Not a link, so a tap on it still moves the story. */
export function MiniPost({
  post,
  clamp = 3,
  foot,
  className = '',
  style,
}: {
  post: PostPreview;
  clamp?: number;
  foot?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const who = post.authorHandle ? `@${post.authorHandle}` : 'someone';
  return (
    <div className={`mp ${className}`} style={style}>
      <header>
        <Face src={post.authorAvatar} name={post.authorName ?? who} />
        <b>{post.authorName ?? who}</b>
        {post.authorName && <span>{who}</span>}
      </header>
      <p style={{ WebkitLineClamp: clamp }}>{post.text}</p>
      {foot && <footer>{foot}</footer>}
    </div>
  );
}
