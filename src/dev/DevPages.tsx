// DEV ONLY previews for the portfolio, clear and board pages. Loaded behind import.meta.env.DEV in main.tsx.
import { useSearchParams } from 'react-router-dom';
import type { ThemeId } from '../core/ai-parse';
import Board from '../pages/Board';
import Clear, { type Card } from '../pages/Clear';
import Portfolio from '../pages/Portfolio';
import { fixtureStory } from './fixtureStory';

const s = fixtureStory;
const more = [
  { id: 'b2', text: 'Unpopular opinion: your landing page does not need a video. It needs one sentence that makes sense.', likes: 2100, reposts: 300, views: 188000 },
  { id: 'b3', text: 'Lagos at 6am is a different city. Quiet, cool, and every generator is still asleep.', likes: 1500, reposts: 120, views: 96000 },
  { id: 'b4', text: 'I redesigned the same button 14 times this week. It is now perfect. Nobody will notice.', likes: 980, reposts: 64, views: 71000 },
  { id: 'b5', text: 'Shipping beats planning. Every single time.', likes: 760, reposts: 90, views: 54000 },
  { id: 'b6', text: 'Football take: the best team does not always win. That is the whole point of watching.', likes: 540, reposts: 22, views: 41000 },
].map((b) => ({
  id: b.id,
  text: b.text,
  createdAt: '2026-08-02T18:00:00Z',
  authorHandle: 'demo',
  authorName: 'Demo Person',
  authorAvatar: null,
  metrics: { likes: b.likes, reposts: b.reposts, replies: 40, quotes: 3, views: b.views },
  url: null,
}));

export function DevPortfolio() {
  const [q] = useSearchParams();
  const theme = (q.get('theme') ?? 'bold') as ThemeId;
  return (
    <Portfolio
      key={theme}
      preview={{
        published: q.get('live') === '1',
        isOwner: q.get('owner') === '1',
        netlifySiteUrl: null,
        page: {
          year: 2026,
          handle: s.user.handle,
          name: s.user.name,
          avatar: null,
          bio: 'Building small tools in public. Writing down what works, and what did not.',
          intro: 'I make small software for people who save more than they read. This year I shipped weekly, posted most evenings, and learned that the best ideas come from my own bookmark pile.',
          theme,
          personas: s.personas.map((p) => ({ name: p.name, emoji: p.emoji, saves: p.postIds.length })),
          bangers: [s.made!.best!, ...more],
          lanes: s.lanes.map((l) => ({ name: l.name, posts: l.postIds.length, proof: [] })),
          numbers: { posts: 124, views: 1_284_000, postsWithViews: 117, likes: 9420, bestMonth: 10 },
          readingList: s.forgotten!.concat(s.personas[0].proof),
        },
      }}
    />
  );
}

const cards: Card[] = s.personas
  .flatMap((p) => p.proof)
  .map((p, i) => ({
    id: p.id,
    text: p.text,
    createdAt: p.createdAt,
    authorId: p.authorHandle ?? 'x',
    authorHandle: p.authorHandle,
    authorName: p.authorName,
    authorAvatar: null,
    links: [],
    metrics: p.metrics,
    summary: i % 2 ? null : 'A builder shares what a year of shipping small products taught them about speed and focus.',
  }));

export function DevClear() {
  const [q] = useSearchParams();
  const left = Number(q.get('left') ?? 64);
  return <Clear demo={{ cards: left ? cards : [], counts: { pile: left, got_it: 22, kept: 7, let_go: 5 } }} />;
}

export function DevBoard() {
  return (
    <Board
      preview={{
        open: true,
        people: 1284,
        authors: [
          { handle: 'paulg', name: 'Paul Graham', avatar: null, people: 412 },
          { handle: 'levelsio', name: '@levelsio', avatar: null, people: 377 },
          { handle: 'naval', name: 'Naval', avatar: null, people: 290 },
          { handle: 'figma', name: 'Figma', avatar: null, people: 188 },
          { handle: 'stripe', name: 'Stripe', avatar: null, people: 120 },
        ],
        personas: [
          { label: 'The Weekend Founder', people: 301 },
          { label: 'The 5am Philosopher', people: 244 },
          { label: 'The Sourdough Optimist', people: 97 },
        ] as never,
      }}
    />
  );
}
