import { useEffect, useState } from 'react';
import type { PublicBoard } from '../core/board';
import { Avatar } from '../components/Avatar';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { get, plain } from '../lib/api';
import { full, plural } from '../lib/format';
import { useReveal, useShowcase } from '../lib/hooks';
import { Line } from '../story/bits';
import type { Me } from '../lib/types';
import './board.css';

export type BoardData = PublicBoard;

export default function Board({ preview }: { preview?: BoardData } = {}) {
  const [data, setData] = useState<BoardData | null>(preview ?? null);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const ref = useReveal<HTMLDivElement>();
  const real = useShowcase();

  useEffect(() => {
    if (!preview) get<BoardData>('/api/board').then(setData, (e) => setError(plain(e)));
    get<Me>('/api/me').then(setMe, () => null);
  }, []);

  const top = Math.max(1, data?.authors[0]?.people ?? 1);
  const topP = Math.max(1, data?.personas[0]?.people ?? 1);

  return (
    <div ref={ref} className="board grain">
      <Header signedIn={!!me?.user} />
      <main>
        <section className="bd-hero rv">
          <p className="kick">The board · live</p>
          <h1>
            <Line d={100}>The internet's</Line>
            <Line d={220}>
              <span className="serif">bookmarks,</span>
            </Line>
            <Line d={340}>2026.</Line>
          </h1>
          <p className="bd-people">
            {data && !data.open ? (
              'Not enough people yet. The board opens once five people have read their year, and it never shows a row fewer than three people share.'
            ) : data && data.people !== null ? (
              <>
                From <b className="bd-big">{plural(data.people, 'person', 'people')}</b> so far. Counts are people, not saves, so one big saver
                can't tip it.
              </>
            ) : error ? (
              error
            ) : (
              'Counting…'
            )}
          </p>
        </section>

        {real && (
          <p className="bd-real rv">
            See a real one: <a href={`/u/${real}`}>@{real}'s page</a> · <a href="/real">watch the real story</a>
          </p>
        )}

        {data && !data.open && (
          <section className="bd-empty">
            <p>Add your year and help open it.</p>
            <a className="btn mark" href="/api/auth/x/start">
              Sign in with X
            </a>
          </section>
        )}

        {data && data.authors.length > 0 && (
          <section className="bd-sec">
            <h2 className="reveal">Most saved accounts</h2>
            <ol className="bd-list">
              {data.authors.map((a, i) => (
                <li key={a.handle} className="reveal" style={{ ['--k' as string]: a.people / top }}>
                  <span className="bd-rank mono">{String(i + 1).padStart(2, '0')}</span>
                  <Avatar src={a.avatar} name={a.name ?? a.handle} size={40} />
                  <a href={`https://x.com/${a.handle}`} target="_blank" rel="noopener noreferrer" className="bd-who">
                    <b>{a.name ?? `@${a.handle}`}</b>
                    <span>@{a.handle}</span>
                  </a>
                  <span className="bd-n">{full(a.people)}</span>
                  <i className="bd-bar" aria-hidden="true" />
                </li>
              ))}
            </ol>
          </section>
        )}

        {data && data.personas.length > 0 && (
          <section className="bd-sec">
            <h2 className="reveal">Who everyone tried to become</h2>
            <ol className="bd-list">
              {data.personas.map((p, i) => (
                <li key={p.label} className="reveal" style={{ ['--k' as string]: p.people / topP }}>
                  <span className="bd-rank mono">{String(i + 1).padStart(2, '0')}</span>
                  <span className="bd-who">
                    <b>{p.label}</b>
                  </span>
                  <span className="bd-n">{plural(p.people, 'person', 'people')}</span>
                  <i className="bd-bar" aria-hidden="true" />
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
