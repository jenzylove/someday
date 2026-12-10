import { useEffect, useState } from 'react';

// The only made up content in the app. It plays inside the hero and is labelled Example.
const FRAMES = [
  { kicker: 'This year', big: '214', line: 'posts saved and never opened again', tone: 'a' },
  { kicker: 'Most of them from', big: 'March', line: 'the month you were going to start everything', tone: 'b' },
  { kicker: 'You tried to become', big: '🚀', line: 'The Weekend Founder', sub: '41 saves of launch threads', tone: 'c' },
  { kicker: 'And also', big: '🥖', line: 'The Sourdough Optimist', sub: '23 saves of bread you did not bake', tone: 'a' },
  { kicker: 'True facts', big: '27', line: 'recipes saved. 0 cooked. The oven is fine.', tone: 'b' },
  { kicker: 'Now, what you made', big: '1.2M', line: 'views on your own posts this year', tone: 'c' },
];

export function HeroStory() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = window.setTimeout(() => setI((n) => (n + 1) % FRAMES.length), 2600);
    return () => window.clearTimeout(t);
  }, [i, paused]);
  const f = FRAMES[i];
  return (
    <div
      className="hero-phone"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onClick={() => setI((n) => (n + 1) % FRAMES.length)}
      role="img"
      aria-label="An example story: 214 posts saved, mostly from March, The Weekend Founder, The Sourdough Optimist, 27 recipes saved and none cooked, then 1.2 million views on your own posts."
    >
      <div className="hp-bars">
        {FRAMES.map((_, n) => (
          <span key={n} className={n < i ? 'done' : n === i ? (paused ? 'now paused' : 'now') : ''} />
        ))}
      </div>
      <span className="hp-example mono">Example</span>
      <div key={i} className={`hp-frame tone-${f.tone}`}>
        <p className="hp-kicker">{f.kicker}</p>
        <p className="hp-big">{f.big}</p>
        <p className="hp-line">{f.line}</p>
        {f.sub && <p className="hp-sub mono">{f.sub}</p>}
      </div>
    </div>
  );
}
