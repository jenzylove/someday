// DEV ONLY. A made up story for previewing the player locally. Never imported by production code:
// main.tsx only loads src/dev when import.meta.env.DEV is true, so the build drops this file.
import type { PostPreview, Story } from '../core/story';

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const post = (id: string, handle: string, name: string, text: string, createdAt: string, m: Partial<PostPreview['metrics']> = {}): PostPreview => ({
  id,
  text,
  createdAt,
  authorHandle: handle,
  authorName: name,
  authorAvatar: null,
  metrics: { likes: 0, reposts: 0, replies: 0, quotes: 0, views: null, ...m },
  url: `https://x.com/${handle}/status/${id}`,
});

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

const timeline: Story['timeline'] = Array.from({ length: 124 }, (_, i) => {
  const day = Math.floor((i / 124) * 340) + 3;
  const d = new Date(Date.UTC(2026, 0, 1) + day * 86_400_000);
  const evening = rand() > 0.45;
  d.setUTCHours(evening ? 19 + Math.floor(rand() * 3) : 8 + Math.floor(rand() * 4), Math.floor(rand() * 60));
  const tuesday = d.getUTCDay() === 2;
  const views = Math.round((evening ? 9000 : 3000) * (tuesday ? 2.2 : 1) * (0.4 + rand() * 1.4));
  return { t: d.toISOString(), views: i % 17 === 0 ? null : views, likes: Math.round(views / 90) };
});

const months = [3, 4, 5, 4, 6, 5, 7, 6, 6, 8, 3, 14].map((count, i) => ({ month: i + 1, count }));
const madeMonths = [6, 8, 11, 9, 13, 10, 12, 9, 14, 50, 9, 7].map((count, i) => ({ month: i + 1, count }));

const best = post(
  'b1',
  'demo',
  'Demo Person',
  'I shipped a tiny tool that reads your bookmarks and tells you who you were trying to become this year.\n\nIt was right. Painfully right.',
  '2026-10-14T20:12:00Z',
  { likes: 4210, reposts: 612, replies: 233, views: 412000 },
);

export const fixtureStory: Story = {
  year: 2026,
  user: { handle: 'demo', name: 'Demo Person', avatar: null },
  saves: {
    read: 98,
    cap: 800,
    capped: false,
    thisYear: 71,
    months,
    busiestMonth: { month: 12, count: 14 },
    topAuthors: [
      { handle: 'paulg', count: 14, name: 'Paul Graham', avatar: null },
      { handle: 'levelsio', count: 9, name: '@levelsio', avatar: null },
      { handle: 'naval', count: 6, name: 'Naval', avatar: null },
    ],
  },
  smallPile: false,
  notes: {
    become: 'Your saves were a business plan, a bread recipe and a 5am alarm. Two out of three is fine.',
    count: 'Most of them are threads on shipping faster. The pile is shipping slower.',
    accounts: 'You saved @paulg 14 times. He would like you to write an essay now.',
    forgotten: 'A sourdough starter guide, still waiting. The starter did not make it either.',
    made: 'You went from saving launch threads to writing your own. Character development.',
    year: 'October was launch month and it shows. 50 posts, mostly about one tiny tool.',
    banger: 'The tool that reads bookmarks read the room. Your biggest post by a mile.',
    versus: 'Last year you watched. This year you posted. The sequel was better.',
    lanes: 'Shipping, bread and essays by other people. A full personality.',
  },
  personas: [
    {
      name: 'The Weekend Founder',
      emoji: '🚀',
      postIds: ids('f', 23),
      proof: [
        post('f0', 'levelsio', '@levelsio', 'Launched 12 startups in 12 months. Here is everything I learned about shipping fast and alone.', '2026-02-03T10:00:00Z'),
        post('f1', 'paulg', 'Paul Graham', 'The best way to get startup ideas is not to try to think of startup ideas. Look for problems, preferably ones you have yourself.', '2026-04-11T10:00:00Z'),
        post('f2', 'marc_louvion', 'Marc Lou', 'My side project made $14k this month. 6 months ago it made $0. A thread on what changed.', '2026-06-20T10:00:00Z'),
      ],
    },
    {
      name: 'The Sourdough Optimist',
      emoji: '🥖',
      postIds: ids('s', 14),
      proof: [
        post('s0', 'bakewithjo', 'Jo Bakes', 'The only sourdough recipe you will ever need. Save this, thank me in 3 days.', '2026-03-08T10:00:00Z'),
        post('s1', 'kitchenlab', 'Kitchen Lab', 'Why your starter is not rising, and the 4 fixes that actually work.', '2026-05-22T10:00:00Z'),
        post('s2', 'bakewithjo', 'Jo Bakes', 'Crumb shot. 78% hydration, 24 hour cold proof. Recipe below.', '2026-09-30T10:00:00Z'),
      ],
    },
    {
      name: 'The 5am Philosopher',
      emoji: '🌅',
      postIds: ids('p', 11),
      proof: [
        post('p0', 'naval', 'Naval', 'Read what you love until you love to read.', '2026-01-15T10:00:00Z'),
        post('p1', 'dailystoic', 'Daily Stoic', 'You have power over your mind, not outside events. Realize this and you will find strength.', '2026-07-04T10:00:00Z'),
        post('p2', 'naval', 'Naval', 'Desire is a contract you make with yourself to be unhappy until you get what you want.', '2026-11-02T10:00:00Z'),
      ],
    },
  ],
  roast: [
    'You saved 14 posts about waking up at 5am.',
    'Your alarm has never heard of any of them.',
    'Three bread recipes. Zero loaves.',
    'Paul Graham is basically your roommate now.',
  ],
  reading: { minutes: 870, estimate: true },
  links: { total: 64, alive: 50, dead: 9, blocked: 5 },
  made: {
    posts: 124,
    views: 1_284_000,
    postsWithViews: 117,
    likes: 9420,
    busiestMonth: { month: 10, count: 50 },
    best,
    bangers: [best],
  },
  lanes: [
    { name: 'Building in public', postIds: ids('l1', 41), proof: [] },
    { name: 'Design rants', postIds: ids('l2', 22), proof: [] },
    { name: 'Lagos life', postIds: ids('l3', 17), proof: [] },
    { name: 'Football takes', postIds: ids('l4', 9), proof: [] },
  ],
  forgotten: [
    post('o1', 'stripe', 'Stripe', 'The complete guide to pricing your first SaaS product. 40 minute read, worth every one.', '2026-05-02T09:00:00Z'),
    post('o2', 'figma', 'Figma', 'Auto layout, explained in one thread.', '2026-05-19T09:00:00Z'),
    post('o3', 'lennysan', 'Lenny', 'How the best PMs write a one pager.', '2026-06-01T09:00:00Z'),
  ],
  timeline,
  madeMonths: { months: madeMonths, cappedMonths: [10] },
  lastYear: {
    year: 2025,
    posts: 61,
    views: 380_000,
    likes: 3100,
    best: post('ly', 'demo', 'Demo Person', 'First post of the year. Let us see where this goes.', '2025-03-01T10:00:00Z', { likes: 410, views: 38000 }),
    months: [],
    cappedMonths: [],
  },
};
