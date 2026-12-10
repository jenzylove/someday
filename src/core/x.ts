import type { Post } from './types';

// Shapes returned by the X API v2 for posts with the fields we ask for.
export interface XUser {
  id: string;
  username: string;
  name?: string;
  profile_image_url?: string;
  description?: string;
  public_metrics?: { followers_count?: number; following_count?: number; tweet_count?: number };
}

export interface XTweet {
  id: string;
  text: string;
  created_at?: string;
  author_id?: string;
  public_metrics?: {
    retweet_count?: number;
    reply_count?: number;
    like_count?: number;
    quote_count?: number;
    impression_count?: number;
  };
  entities?: { urls?: { expanded_url?: string; unwound_url?: string }[] };
  note_tweet?: { text?: string };
}

export interface XPage {
  data?: XTweet[];
  includes?: { users?: XUser[] };
  meta?: { next_token?: string; result_count?: number };
}

const X_HOSTS = /^(?:www\.|mobile\.)?(?:x\.com|twitter\.com|t\.co|pic\.x\.com|pic\.twitter\.com)$/i;

/** True for links that point outside X (articles, videos, repos). */
export function isOutsideLink(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    return !X_HOSTS.test(u.hostname);
  } catch {
    return false;
  }
}

/** X sends text with HTML entities escaped. */
export function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

/** Drop the trailing t.co links X appends for media and quoted posts. */
export function cleanText(text: string): string {
  return decodeEntities(text).replace(/\s*https:\/\/t\.co\/\w+\s*$/g, '').trim();
}

export function linksOf(t: XTweet): string[] {
  const urls = (t.entities?.urls ?? [])
    .map((u) => u.unwound_url ?? u.expanded_url)
    .filter((u): u is string => !!u && isOutsideLink(u));
  return [...new Set(urls)];
}

/** Map one X API post plus its author lookup into our Post shape. */
export function fromX(t: XTweet, users: Map<string, XUser>): Post {
  const author = t.author_id ? users.get(t.author_id) : undefined;
  const m = t.public_metrics ?? {};
  return {
    id: t.id,
    text: cleanText(t.note_tweet?.text ?? t.text),
    createdAt: t.created_at ?? new Date(0).toISOString(),
    authorId: t.author_id ?? '',
    authorHandle: author?.username ?? null,
    authorName: author?.name ?? null,
    authorAvatar: author?.profile_image_url ?? null,
    links: linksOf(t),
    metrics: {
      likes: m.like_count ?? 0,
      reposts: m.retweet_count ?? 0,
      replies: m.reply_count ?? 0,
      quotes: m.quote_count ?? 0,
      views: typeof m.impression_count === 'number' ? m.impression_count : null,
    },
  };
}

/** Map a whole page of X results. */
export function fromXPage(page: XPage): Post[] {
  const users = new Map((page.includes?.users ?? []).map((u) => [u.id, u]));
  return (page.data ?? []).map((t) => fromX(t, users));
}
