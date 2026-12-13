import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { get } from '../lib/api';
import { useReveal, useToast } from '../lib/hooks';
import type { Me } from '../lib/types';
import { Face, Line, Marquee, Odo, Shape, Words } from '../story/bits';
import { HeroStory } from './HeroStory';
import './landing.css';

const NOTES: Record<string, string> = {
  failed: "X didn't let us in that time. Try again in a minute.",
  cancelled: 'No worries. Nothing was read.',
};

const FAQ = [
  {
    q: 'Does it cost anything?',
    a: 'No. Someday is free. We pay X and the AI for every read, so there is a daily cap. If you see "full for today", come back tomorrow.',
  },
  {
    q: 'Do you know when I saved something?',
    a: 'No. X tells us when a post was written, not when you saved it, so we never claim a save date.',
  },
  {
    q: 'Who decides the numbers?',
    a: 'Code. Every count, every best post and every dead link is worked out by code from what X returns. The AI only writes words, and every persona has to point at real posts you saved.',
  },
  {
    q: 'What does Let go do?',
    a: 'It removes that bookmark from your X account. Got it and Keep for 2027 only change things inside Someday.',
  },
  {
    q: 'Can I delete everything?',
    a: 'Yes. One button on your story removes your account, your pile, your story and your page from our database.',
  },
  {
    q: 'Why only my last saves?',
    a: 'X hands bookmarks back newest first and each read costs money, so we read your most recent ones and say exactly how many on the first card.',
  },
];

export function Landing() {
  const [params] = useSearchParams();
  const [me, setMe] = useState<Me | null>(null);
  const [toast, showToast] = useToast();
  const ref = useReveal<HTMLDivElement>();

  useEffect(() => {
    get<Me>('/api/me').then(setMe, () => setMe({ user: null }));
  }, []);
  useEffect(() => {
    const s = params.get('signin');
    if (s && NOTES[s]) showToast(NOTES[s]);
    if (params.get('full')) showToast('Someday is full for today. Come back tomorrow.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const signedIn = !!me?.user;
  const cta = (cls = 'btn big-cta') =>
    signedIn ? (
      <a href="/app" className={cls}>
        Open your story <span aria-hidden="true">→</span>
      </a>
    ) : (
      <a href="/api/auth/x/start" className={cls}>
        Sign in with X <span aria-hidden="true">→</span>
      </a>
    );

  return (
    <div ref={ref} className="landing grain">
      <Header signedIn={signedIn} />

      <section className="hero rv">
        <Shape kind="ring" d={200} style={{ right: '-18vw', top: '-6vw', width: '52vw' }} />
        <div className="hero-copy">
          <p className="kick">
            <Line d={100}>Your 2026, read from your bookmarks</Line>
          </p>
          <h1>
            <Line d={200}>Your bookmarks</Line>
            <Line d={320}>know who you</Line>
            <Line d={440}>
              <span className="serif">wanted to become.</span>
            </Line>
          </h1>
          <p className="lede rise" style={{ ['--d' as string]: '650ms' }}>
            Someday reads the posts you saved and plays them back as your year. Who you tried to be, what you never read,
            what you actually made. Then it turns the good stuff into a page you can send anywhere.
          </p>
          <div className="hero-cta rise" style={{ ['--d' as string]: '800ms' }}>
            {cta()}
            <span className="kick">Free · one tap · delete anytime</span>
          </div>
        </div>
        <HeroStory />
      </section>

      <div className="band rv">
        <Marquee text="saved for later ✦ read never ✦ the founder you meant to be ✦ 27 recipes ✦ dead links ✦ keep for 2027 ✦ let go" />
      </div>

      <section id="shows" className="sec bone rv" style={{ ['--a' as string]: 'var(--pink)' }}>
        <div className="sec-head">
          <p className="kick">
            <Line>01 · What it shows you</Line>
          </p>
          <h2>
            <Line d={100}>A year in review,</Line>
            <Line d={200}>
              <span className="serif hi">from your saves.</span>
            </Line>
          </h2>
        </div>
        <ol className="shows">
          {SHOWS.map(([t, d], n) => (
            <li key={t} className="reveal" style={{ transitionDelay: `${(n % 4) * 60}ms` }}>
              <span className="mono">{String(n + 1).padStart(2, '0')}</span>
              <b>{t}</b>
              <p>{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="how" className="sec how rv" style={{ ['--a' as string]: 'var(--blue)' }}>
        <div className="sec-head">
          <p className="kick">
            <Line>02 · How it works</Line>
          </p>
          <h2>
            <Line d={100}>Code counts.</Line>
            <Line d={200}>
              <span className="serif acc">The AI only talks.</span>
            </Line>
          </h2>
        </div>
        <div
          className="flow"
          role="img"
          aria-label="You sign in with X. Functions read your bookmarks and posts. Code counts everything. The AI Gateway writes the words. Netlify Database keeps your pile, story and page."
        >
          {FLOW.map(([t, d, cls], n) => (
            <div key={t} className={`node ${cls} reveal`} style={{ transitionDelay: `${n * 90}ms` }}>
              <span className="mono">{String(n + 1).padStart(2, '0')}</span>
              <b>{t}</b>
              {d && <small>{d}</small>}
            </div>
          ))}
        </div>
        <div className="steps">
          {STEPS.map(([n, t], k) => (
            <div key={n} className="reveal" style={{ transitionDelay: `${k * 90}ms` }}>
              <span className="serif step-n">{n}</span>
              <p>{t}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="portfolio" className="sec bone rv" style={{ ['--a' as string]: 'var(--violet)' }}>
        <div className="sec-head">
          <p className="kick">
            <Line>03 · The portfolio</Line>
          </p>
          <h2>
            <Line d={100}>Your best work,</Line>
            <Line d={200}>
              <span className="serif hi">on one page.</span>
            </Line>
          </h2>
          <p className="sec-lede reveal">Creator programs and brand deals ask for your best posts. Someday builds the page from real numbers, in one of five looks.</p>
        </div>
        <div className="pf-demo rv">
          <span className="pf-example">Example</span>
          <div className="pfd-who">
            <Face src={null} name="Ada" className="pop" />
            <span className="mono">@ada.builds · 2026</span>
          </div>
          <p className="pfd-name">
            <Words text="Ada Okafor" d={150} step={90} />
          </p>
          <p className="pfd-bio">Building small tools in public. Writing down what works.</p>
          <p className="pfd-nums">
            <b>
              <Odo text="312" d={400} />
            </b>{' '}
            posts. <b className="acc">
              <Odo text="1.2M" d={550} />
            </b>{' '}
            views. Busiest in <span className="serif">May.</span>
          </p>
          <div className="pfd-lanes">
            <span>Shipping notes</span>
            <span>Lagos tech</span>
            <span>Design teardowns</span>
          </div>
        </div>
        <ul className="points">
          {POINTS.map((t, n) => (
            <li key={t} className="reveal" style={{ transitionDelay: `${n * 70}ms` }}>
              <span className="mono">{String(n + 1).padStart(2, '0')}</span>
              {t}
            </li>
          ))}
        </ul>
      </section>

      <section id="privacy" className="sec rv" style={{ ['--a' as string]: 'var(--mint)' }}>
        <div className="sec-head">
          <p className="kick">
            <Line>04 · What we store</Line>
          </p>
          <h2>
            <Line d={100}>Your pile is</Line>
            <Line d={200}>
              <span className="serif acc">yours.</span>
            </Line>
          </h2>
        </div>
        <div className="store">
          {STORE.map(([t, d], n) => (
            <div key={t} className="reveal" style={{ transitionDelay: `${n * 80}ms` }}>
              <h3 className="serif">{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="netlify" className="sec bone rv" style={{ ['--a' as string]: 'var(--lime)' }}>
        <div className="sec-head">
          <p className="kick">
            <Line>05 · Built on Netlify</Line>
          </p>
          <h2>
            <Line d={100}>Three parts,</Line>
            <Line d={200}>
              <span className="serif hi">one platform.</span>
            </Line>
          </h2>
        </div>
        <div className="nl">
          {NETLIFY.map(([t, d], n) => (
            <div key={t} className="reveal" style={{ transitionDelay: `${n * 90}ms` }}>
              <b>{t}</b>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="sec rv" style={{ ['--a' as string]: 'var(--pink)' }}>
        <div className="sec-head">
          <p className="kick">
            <Line>06 · Questions</Line>
          </p>
          <h2>
            <Line d={100}>
              <span className="serif acc">Fair</span> questions.
            </Line>
          </h2>
        </div>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q} className="reveal">
              <summary>
                {f.q}
                <i aria-hidden="true" />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="closing rv">
        <h2>
          <Line>Clear the pile.</Line>
          <Line d={120}>
            <span className="serif">Keep</span> what
          </Line>
          <Line d={240}>matters.</Line>
        </h2>
        <div className="rise" style={{ ['--d' as string]: '400ms' }}>
          {cta('btn big-cta ink')}
        </div>
      </section>

      <Footer />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

const SHOWS: [string, string][] = [
  ['The count', 'How many posts you saved, with the window stated plainly.'],
  ['The month', 'When the posts you keep were written. Never a made up save date.'],
  ['The accounts', 'The people you saved most. One gets a crown.'],
  ['The reveal', 'The three people you tried to become, each proven by real saves.'],
  ['The forgotten', 'Something from months ago, still sitting in your pile.'],
  ['The roast', 'Only true lines. Counted by code, phrased with a grin.'],
  ['The debt', 'Hours of reading you owe yourself, and the links that died.'],
  ['The turn', 'Then your own year: posts, views, likes.'],
  ['Your rhythm', 'Month by month, plus your best day and hour, in your time.'],
  ['The banger', 'Your biggest post, framed like a trophy.'],
  ['You vs 2025', 'Up or down, with real percentages.'],
  ['Your lanes', 'What you actually post about.'],
];

const FLOW: [string, string, string][] = [
  ['You', '', 'you'],
  ['Sign in with X', 'read bookmarks and posts', ''],
  ['Code counts', 'numbers, best posts, dead links', 'code'],
  ['AI Gateway writes', 'personas, roast, summaries, bio', 'ai'],
  ['Netlify Database keeps', 'your pile, story and page', 'db'],
];

const STEPS: [string, string][] = [
  ['1', 'Sign in with X. We ask to read your bookmarks and posts, and to remove a bookmark only when you tap Let go.'],
  ['2', 'Watch it read. Every step shows up live. About a minute for most piles.'],
  ['3', 'Tap through your story, then clear the pile one save at a time.'],
];

const POINTS = [
  'Your best posts, ranked by likes, reposts, replies and views.',
  'What you post about, grouped from your own posts.',
  'Five looks. The AI picks one that fits; you can switch.',
  'Put it on your own Netlify site with one sign in. You own it.',
];

const STORE: [string, string][] = [
  ['We keep', 'Your handle, name and picture. The posts you saved and your own public posts. Your story, your page and where you are in the pile.'],
  ['We lock', 'Your X sign in, encrypted before it touches the database. We never see your password.'],
  ['We never', 'Post for you, sell anything, or show your pile to anyone. The board only shows counts across everyone.'],
  ['You can', 'Delete everything with one button. Your page stays private until you publish it.'],
];

const NETLIFY: [string, string][] = [
  ['AI Gateway', 'Finds your personas, groups your posts into lanes, phrases the roast, writes the two line summary on every card you clear, and drafts your bio.'],
  ['Netlify Database', 'Holds your pile and swipe progress, serves your portfolio, shares one summary of a post with everyone who saved it, runs the board and the daily spend cap.'],
  ['Functions', 'Sign in with X, read in the background while you watch, check every link.'],
];
