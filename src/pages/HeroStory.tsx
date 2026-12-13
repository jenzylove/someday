import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { slides as slideList } from '../core/story';
import { accentOf, SlideView } from '../story/Slides';
import '../story/story.css';
import { exampleStory } from './exampleStory';

// The only made up story in the app. It plays the real slides, small, and is labelled Example.
const SHOW = ['count', 'month', 'persona', 'roast', 'turn', 'banger', 'lanes'];
const MS = 3400;
const noop = () => {};

export function HeroStory() {
  const list = useMemo(() => slideList(exampleStory).filter((s) => SHOW.includes(s.kind) && (s.kind !== 'persona' || s.index === 0)), []);
  const [i, setI] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [beat, setBeat] = useState(0);
  const [paused, setPaused] = useState(false);
  const slide = list[i];
  const beats = slide.kind === 'roast' ? exampleStory.roast.length : 1;

  const next = () => {
    if (beat < beats - 1) return setBeat((b) => b + 1);
    setPrev(i);
    setBeat(0);
    setI((n) => (n + 1) % list.length);
  };

  useEffect(() => {
    if (paused) return;
    const t = window.setTimeout(next, slide.kind === 'roast' ? 1300 : MS);
    return () => window.clearTimeout(t);
  });
  useEffect(() => {
    if (prev === null) return;
    const t = window.setTimeout(() => setPrev(null), 750);
    return () => window.clearTimeout(t);
  }, [prev]);

  const layers = prev !== null ? [prev, i] : [i];
  return (
    <div className="hero-device">
      <div
        className="hero-stage"
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onClick={next}
        role="img"
        aria-label="An example story: 214 saves, mostly from March, The Weekend Founder, a roast about 27 recipes saved and none cooked, then 312 posts of your own and a post with 1.2 million views."
        style={{ ['--a' as string]: accentOf(slide) } as CSSProperties}
      >
        {layers.map((n) => (
          <div
            key={n}
            className={`st-layer ${n === i ? (prev === null ? 'cur' : 'cur fwd') : 'old'}`}
            style={{ ['--ox' as string]: '100%', ['--oy' as string]: '50%', ['--a' as string]: accentOf(list[n]) } as CSSProperties}
            aria-hidden="true"
          >
            <div className={`sl ${n % 2 ? 'light' : 'dark'}`}>
              <SlideView story={exampleStory} slide={list[n]} beat={n === i ? beat : 0} onSaveCard={noop} onReplay={noop} note={null} />
            </div>
          </div>
        ))}
        <div className={`st-bars ${i % 2 ? 'light' : 'dark'}`} aria-hidden="true">
          {list.map((_, n) => (
            <span key={n}>
              <i
                key={n === i ? `r${i}` : n}
                className={`fill${n === i && !paused ? ' run' : ''}`}
                style={{ transform: n < i ? 'scaleX(1)' : undefined, ['--ms' as string]: `${MS}ms` } as CSSProperties}
              />
            </span>
          ))}
        </div>
        <div className="st-grain" aria-hidden="true" />
        <span className="hero-example">Example</span>
      </div>
    </div>
  );
}
