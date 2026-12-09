// Shapes the app works with after reading from X. Counts are real numbers
// read from X; nothing here is ever estimated except where a field says so.

export interface PostMetrics {
  likes: number;
  reposts: number;
  replies: number;
  quotes: number;
  views: number | null; // X does not always return impressions
}

export interface Post {
  id: string;
  text: string;
  createdAt: string; // ISO time the post was written (not when it was saved)
  authorId: string;
  authorHandle: string | null;
  links: string[]; // expanded outside links found in the post
  metrics: PostMetrics;
}

export interface Persona {
  name: string;
  emoji: string;
  postIds: string[]; // the saves that prove it
}

export interface MonthCount {
  month: number; // 1 to 12
  count: number;
}
