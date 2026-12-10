import type { Post } from './types';
import { cleanText, isOutsideLink } from './x';

// Apify X scrapers differ slightly in field names. This reads the common ones
// and ignores anything it does not recognise, so a missing field never becomes a made up number.
export type ApifyItem = Record<string, unknown>;

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

function pick(o: ApifyItem, keys: string[]): unknown {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
}

/** True when the item is a reply or a plain repost; those are not the user's own work. */
export function isReplyOrRepost(o: ApifyItem): boolean {
  if (o.isReply === true || o.isRetweet === true || o.isRepost === true) return true;
  if (o.retweetedTweet || o.retweet) return true;
  const text = str(pick(o, ['fullText', 'full_text', 'text'])) ?? '';
  return /^RT @/.test(text);
}

function urlsOf(o: ApifyItem): string[] {
  const out: string[] = [];
  const entities = o.entities as { urls?: { expanded_url?: string; expandedUrl?: string }[] } | undefined;
  for (const u of entities?.urls ?? []) {
    const url = u.expanded_url ?? u.expandedUrl;
    if (url) out.push(url);
  }
  return [...new Set(out.filter(isOutsideLink))];
}

/** Map one scraper item to a Post. Returns null when the item has no id or text. */
export function fromApify(o: ApifyItem): Post | null {
  const id = str(pick(o, ['id', 'id_str', 'tweetId']));
  const text = str(pick(o, ['fullText', 'full_text', 'text']));
  if (!id || text === null) return null;
  const author = (o.author ?? o.user ?? {}) as ApifyItem;
  const created = str(pick(o, ['createdAt', 'created_at']));
  const date = created ? new Date(created) : null;
  return {
    id,
    text: cleanText(text),
    createdAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : new Date(0).toISOString(),
    authorId: str(pick(author, ['id', 'id_str', 'userId'])) ?? '',
    authorHandle: str(pick(author, ['userName', 'username', 'screen_name'])),
    authorName: str(pick(author, ['name'])),
    authorAvatar: str(pick(author, ['profilePicture', 'profile_image_url_https', 'profile_image_url'])),
    links: urlsOf(o),
    metrics: {
      likes: num(pick(o, ['likeCount', 'favorite_count', 'likes'])) ?? 0,
      reposts: num(pick(o, ['retweetCount', 'retweet_count', 'reposts'])) ?? 0,
      replies: num(pick(o, ['replyCount', 'reply_count', 'replies'])) ?? 0,
      quotes: num(pick(o, ['quoteCount', 'quote_count', 'quotes'])) ?? 0,
      views: num(pick(o, ['viewCount', 'views', 'impression_count'])),
    },
  };
}

/** Keep only the user's own original posts and quotes, mapped and de duplicated. */
export function ownPostsFromApify(items: ApifyItem[], handle: string): Post[] {
  const seen = new Set<string>();
  const out: Post[] = [];
  for (const item of items) {
    if (isReplyOrRepost(item)) continue;
    const p = fromApify(item);
    if (!p || seen.has(p.id)) continue;
    if (p.authorHandle && p.authorHandle.toLowerCase() !== handle.toLowerCase()) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}
