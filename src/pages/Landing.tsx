import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { get } from '../lib/api';
import { useReveal, useToast } from '../lib/hooks';
import type { Me } from '../lib/types';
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
  const cta = signedIn ? (
    <a href="/app" className="btn mark">
      Open your story
    </a>
  ) : (
    <a href="/api/auth/x/start" className="btn mark">
      Sign in with X
    </a>
  );

  return (
    <div ref={ref} className="landing">
      <Header signedIn={signedIn} />

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow mono">Your 2026, read from your bookmarks</p>
          <h1>
            Your bookmarks know who you <span className="serif">wanted to become</span> in 2026.
          </h1>
          <p className="lede">
            Someday reads the posts you saved and shows you the people you were trying to be. Then it shows what you
            actually made, and turns it into a page you can send anywhere.
          </p>
          <div className="hero-cta">
            {cta}
            <span className="hero-note">Free. One tap. Delete anytime.</span>
          </div>
        </div>
        <HeroStory />
      </section>

      <div className="ticker" aria-hidden="true">
        <div>
          {Array.from({ length: 2 }).map((_, k) => (
            <span key={k}>
              saved for later · read never · the founder you meant to be · 27 recipes · dead links · keep for 2027 · let go ·
              what you actually made ·{' '}
            </span>
          ))}
        </div>
      </div>

      <section id="shows" className="sec">
        <p className="sec-num mono reveal">01</p>
        <h2 className="reveal">
          What it <span className="serif">shows</span> you
        </h2>
        <ol className="shows">
          {[
            ['The count', 'How many posts you saved, from your most recent saves, with the window stated plainly.'],
            ['The month', 'Which month the posts you keep came from. Written date, never a made up save date.'],
            ['The accounts', 'The people you saved most, with faces.'],
            ['The reveal', 'The three people you tried to become, each one proven by real posts you saved.'],
            ['The roast', 'Only lines that are true. Counted by code, phrased with a grin.'],
            ['The debt', 'Hours of reading waiting for you, and the links inside your saves that no longer load.'],
            ['The turn', 'Then your own year: posts, views, your best post, and what you post about.'],
          ].map(([t, d], n) => (
            <li key={t} className="reveal" style={{ transitionDelay: `${n * 50}ms` }}>
              <span className="mono">{String(n + 1).padStart(2, '0')}</span>
              <div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="how" className="sec">
        <p className="sec-num mono reveal">02</p>
        <h2 className="reveal">
          How it <span className="serif">works</span>
        </h2>
        <div className="flow reveal" role="img" aria-label="You sign in with X. Functions read your bookmarks and posts. Code counts everything. The AI Gateway writes the words. Netlify Database keeps your pile, story and page.">
          <div className="node you">You</div>
          <div className="wire" />
          <div className="node">Sign in with X</div>
          <div className="wire" />
          <div className="node split">
            <span>Your bookmarks</span>
            <span>Your posts</span>
          </div>
          <div className="wire" />
          <div className="node code">
            Code counts
            <small>numbers, best posts, dead links</small>
          </div>
          <div className="wire" />
          <div className="node ai">
            AI writes words
            <small>personas, roast, summaries, bio</small>
          </div>
          <div className="wire" />
          <div className="node db">
            Kept in Netlify Database
            <small>your pile, story and page</small>
          </div>
        </div>
        <div className="how-steps">
          <p className="reveal">
            <b>One.</b> Sign in with X. We ask to read your bookmarks and posts, and to remove a bookmark only when you tap
            Let go.
          </p>
          <p className="reveal">
            <b>Two.</b> Watch it read. You see every step as it happens, about a minute for most piles.
          </p>
          <p className="reveal">
            <b>Three.</b> Tap through your story, then clear the pile one save at a time.
          </p>
        </div>
      </section>

      <section id="portfolio" className="sec portfolio-sec">
        <p className="sec-num mono reveal">03</p>
        <h2 className="reveal">
          The <span className="serif">portfolio</span>
        </h2>
        <p className="sec-lede reveal">
          Creator programs and brand deals ask for your best work. Someday builds the page for you, from real numbers.
        </p>
        <div className="pf-demo reveal">
          <span className="mono pf-example">Example</span>
          <div className="pf-head">
            <span className="pf-avatar" />
            <div>
              <b>Ada Okafor</b>
              <span>@ada.builds</span>
            </div>
          </div>
          <p className="pf-bio">Building small tools in public. Writing down what works.</p>
          <div className="pf-nums">
            <div>
              <b>312</b>posts
            </div>
            <div>
              <b>1.2M</b>views
            </div>
            <div>
              <b>May</b>best month
            </div>
          </div>
          <div className="pf-lanes">
            <span>Shipping notes</span>
            <span>Lagos tech</span>
            <span>Design teardowns</span>
          </div>
        </div>
        <ul className="pf-points">
          <li className="reveal">Your best posts, ranked by likes, reposts, replies and views.</li>
          <li className="reveal">What you post about, grouped from your own posts.</li>
          <li className="reveal">Five hand made looks. The AI picks one that fits; you can switch.</li>
          <li className="reveal">Put it on your own Netlify site with one sign in. You own it.</li>
        </ul>
      </section>

      <section id="privacy" className="sec">
        <p className="sec-num mono reveal">04</p>
        <h2 className="reveal">
          What we <span className="serif">store</span>
        </h2>
        <div className="store-grid">
          <div className="reveal">
            <h3>We keep</h3>
            <p>Your handle, name and picture. The posts you saved and your own public posts. Your story, your page and where you are in the pile.</p>
          </div>
          <div className="reveal">
            <h3>We lock</h3>
            <p>Your X sign in, encrypted before it touches the database. We never see your password.</p>
          </div>
          <div className="reveal">
            <h3>We never</h3>
            <p>Post for you, sell anything, or show your pile to anyone. The board only shows counts across everyone.</p>
          </div>
          <div className="reveal">
            <h3>You can</h3>
            <p>Delete everything with one button. Your page is private until you publish it.</p>
          </div>
        </div>
      </section>

      <section id="netlify" className="sec netlify-sec">
        <p className="sec-num mono reveal">05</p>
        <h2 className="reveal">
          Built on <span className="serif">Netlify</span>
        </h2>
        <div className="nl-rows">
          <div className="reveal">
            <h3>AI Gateway</h3>
            <p>Finds your three personas, groups your posts into lanes, phrases the roast, writes the two line summary on every card you clear, and drafts your bio.</p>
          </div>
          <div className="reveal">
            <h3>Netlify Database</h3>
            <p>Holds your pile and swipe progress, serves your portfolio page, shares one summary of a post with everyone who saved it, runs the board and keeps the daily spend cap.</p>
          </div>
          <div className="reveal">
            <h3>Functions</h3>
            <p>Sign in with X, read in the background while you watch, check every link.</p>
          </div>
        </div>
      </section>

      <section id="faq" className="sec">
        <p className="sec-num mono reveal">06</p>
        <h2 className="reveal">
          <span className="serif">Questions</span>
        </h2>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q} className="reveal">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="closing">
        <h2 className="reveal">
          Clear the pile. <span className="serif">Keep</span> what matters.
        </h2>
        <div className="reveal">{cta}</div>
      </section>

      <Footer />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
