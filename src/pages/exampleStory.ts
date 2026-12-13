// The landing page example. Made up on purpose and always shown with an "Example" label.
import type { PostPreview, Story } from '../core/story';

const post = (id: string, handle: string, name: string, text: string, createdAt: string, m: Partial<PostPreview['metrics']> = {}): PostPreview => ({
  id,
  text,
  createdAt,
  authorHandle: handle,
  authorName: name,
  authorAvatar: null,
  metrics: { likes: 0, reposts: 0, replies: 0, quotes: 0, views: null, ...m },
  url: null,
});
const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`);

const best = post('b', 'you', 'You', 'Shipped the thing. It is small, it is ugly, and 400 people used it before lunch.', '2026-05-14T19:00:00Z', {
  likes: 8100,
  reposts: 940,
  replies: 310,
  views: 1_200_000,
});

export const exampleStory: Story = {
  year: 2026,
  user: { handle: 'you', name: 'You', avatar: null },
  saves: {
    read: 214,
    cap: 800,
    capped: false,
    thisYear: 171,
    months: [9, 12, 31, 14, 13, 15, 12, 16, 11, 14, 12, 12].map((count, i) => ({ month: i + 1, count })),
    busiestMonth: { month: 3, count: 31 },
    topAuthors: [
      { handle: 'shipdaily', count: 19, name: 'Ship Daily', avatar: null },
      { handle: 'breadlab', count: 11, name: 'Bread Lab', avatar: null },
      { handle: 'slowmornings', count: 8, name: 'Slow Mornings', avatar: null },
    ],
  },
  smallPile: false,
  personas: [
    {
      name: 'The Weekend Founder',
      emoji: '🚀',
      postIds: ids('f', 41),
      proof: [
        post('f0', 'shipdaily', 'Ship Daily', 'Launched 12 tiny products in 12 months. Here is everything I learned.', '2026-02-03T10:00:00Z'),
        post('f1', 'indiecal', 'Indie Cal', 'Your first 100 users will come from one place. Find it.', '2026-04-11T10:00:00Z'),
        post('f2', 'shipdaily', 'Ship Daily', 'My side project made its first $1k this month. A thread.', '2026-06-20T10:00:00Z'),
      ],
    },
    {
      name: 'The Sourdough Optimist',
      emoji: '🥖',
      postIds: ids('s', 23),
      proof: [
        post('s0', 'breadlab', 'Bread Lab', 'The only sourdough recipe you will ever need. Save this.', '2026-03-08T10:00:00Z'),
        post('s1', 'breadlab', 'Bread Lab', 'Why your starter is not rising, and four fixes that work.', '2026-05-22T10:00:00Z'),
        post('s2', 'ovenclub', 'Oven Club', 'Crumb shot. 24 hour cold proof. Recipe below.', '2026-09-30T10:00:00Z'),
      ],
    },
  ],
  roast: ['27 recipes saved.', '0 cooked.', 'The oven is fine. It is waiting.'],
  reading: { minutes: 1140, estimate: true },
  links: { total: 88, alive: 71, dead: 12, blocked: 5 },
  made: {
    posts: 312,
    views: 4_800_000,
    postsWithViews: 300,
    likes: 41_000,
    busiestMonth: { month: 5, count: 44 },
    best,
    bangers: [best],
  },
  lanes: [
    { name: 'Shipping notes', postIds: ids('l1', 120), proof: [] },
    { name: 'Lagos tech', postIds: ids('l2', 64), proof: [] },
    { name: 'Design teardowns', postIds: ids('l3', 40), proof: [] },
  ],
};
