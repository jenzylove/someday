import type { Story } from '../../src/core/story';
import type { Post, SaveState } from '../../src/core/types';
import type { XUser } from '../../src/core/x';
import { sql } from './db';

// All reads and writes to Netlify Database live here, so the functions stay short.

interface PostRow {
  id: string;
  author_id: string | null;
  author_handle: string | null;
  author_name: string | null;
  author_avatar: string | null;
  text: string;
  created_at: string | Date | null;
  links: string[] | string;
  metrics: Post['metrics'] | string;
}

function json<T>(v: T | string): T {
  return typeof v === 'string' ? (JSON.parse(v) as T) : v;
}

export function rowToPost(r: PostRow): Post {
  return {
    id: r.id,
    text: r.text,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date(0).toISOString(),
    authorId: r.author_id ?? '',
    authorHandle: r.author_handle,
    authorName: r.author_name,
    authorAvatar: r.author_avatar,
    links: json<string[]>(r.links ?? []),
    metrics: json<Post['metrics']>(r.metrics),
  };
}

// ---- users

export interface UserRow {
  id: string;
  handle: string;
  name: string | null;
  avatar_url: string | null;
  bio: string | null;
  last_read_at: string | null;
}

export async function upsertUser(u: XUser, tokensEnc: string): Promise<void> {
  await sql()`insert into users (id, handle, name, avatar_url, bio, tokens_enc)
    values (${u.id}, ${u.username}, ${u.name ?? null}, ${u.profile_image_url ?? null}, ${u.description ?? null}, ${tokensEnc})
    on conflict (id) do update set handle = excluded.handle, name = excluded.name,
      avatar_url = excluded.avatar_url, bio = excluded.bio, tokens_enc = excluded.tokens_enc`;
}

export async function getUser(id: string): Promise<UserRow | null> {
  const rows = await sql()<UserRow>`select id, handle, name, avatar_url, bio, last_read_at from users where id = ${id}`;
  return rows[0] ?? null;
}

export async function markRead(id: string): Promise<void> {
  await sql()`update users set last_read_at = now() where id = ${id}`;
}

export async function deleteUser(id: string): Promise<void> {
  await sql()`delete from users where id = ${id}`;
  try {
    await sql()`delete from user_spend where user_id = ${id}`;
  } catch {
    // the ledger may not exist yet; nothing of theirs is in it then
  }
  // Drop post text nobody else has saved or written, so nothing of theirs is left behind.
  await sql()`delete from posts p where not exists (select 1 from saves s where s.post_id = p.id)
    and not exists (select 1 from own_posts o where o.post_id = p.id)`;
}

// ---- posts (shared memory)

export async function upsertPosts(posts: Post[]): Promise<void> {
  for (let i = 0; i < posts.length; i += 25) {
    await Promise.all(
      posts.slice(i, i + 25).map(
        (p) => sql()`insert into posts (id, author_id, author_handle, author_name, author_avatar, text, created_at, links, metrics)
          values (${p.id}, ${p.authorId}, ${p.authorHandle}, ${p.authorName ?? null}, ${p.authorAvatar ?? null}, ${p.text},
            ${p.createdAt}, ${JSON.stringify(p.links)}::jsonb, ${JSON.stringify(p.metrics)}::jsonb)
          on conflict (id) do update set text = excluded.text, metrics = excluded.metrics, links = excluded.links,
            author_handle = excluded.author_handle, author_name = excluded.author_name,
            author_avatar = excluded.author_avatar, seen_at = now()`,
      ),
    );
  }
}

// ---- saves

/** Store a full read of the pile. Saves gone from X are dropped unless the user already acted on them. */
export async function storeFullPile(userId: string, posts: Post[], capped: boolean): Promise<void> {
  await upsertPosts(posts);
  for (let i = 0; i < posts.length; i++) {
    await sql()`insert into saves (user_id, post_id, position) values (${userId}, ${posts[i].id}, ${i})
      on conflict (user_id, post_id) do update set position = excluded.position`;
  }
  if (!capped) {
    const ids = posts.map((p) => p.id);
    await sql()`delete from saves where user_id = ${userId} and state = 'pile' and not (post_id = any(${ids}))`;
  }
}

/** Put newly read saves on top of the pile, keeping everything already there. */
export async function storeNewSaves(userId: string, posts: Post[]): Promise<void> {
  if (posts.length === 0) return;
  await upsertPosts(posts);
  await sql()`update saves set position = position + ${posts.length} where user_id = ${userId}`;
  for (let i = 0; i < posts.length; i++) {
    await sql()`insert into saves (user_id, post_id, position) values (${userId}, ${posts[i].id}, ${i})
      on conflict (user_id, post_id) do update set position = excluded.position`;
  }
}

export async function loadSaves(userId: string): Promise<(Post & { state: SaveState })[]> {
  const rows = await sql()<PostRow & { state: SaveState }>`
    select p.*, s.state from saves s join posts p on p.id = s.post_id
    where s.user_id = ${userId} order by s.position`;
  return rows.map((r) => ({ ...rowToPost(r), state: r.state }));
}

export async function savedIds(userId: string): Promise<Set<string>> {
  const rows = await sql()<{ post_id: string }>`select post_id from saves where user_id = ${userId}`;
  return new Set(rows.map((r) => r.post_id));
}

export async function setSaveState(userId: string, postId: string, state: SaveState): Promise<boolean> {
  const rows = await sql()<{ post_id: string }>`update saves set state = ${state}, updated_at = now()
    where user_id = ${userId} and post_id = ${postId} returning post_id`;
  return rows.length > 0;
}

/** Put a card back on the pile. A post already let go stays gone, because it is gone on X too. */
export async function undoSave(userId: string, postId: string): Promise<boolean> {
  const rows = await sql()<{ post_id: string }>`update saves set state = 'pile', updated_at = now()
    where user_id = ${userId} and post_id = ${postId} and state in ('got_it', 'kept') returning post_id`;
  return rows.length > 0;
}

export async function pileCounts(userId: string): Promise<Record<SaveState, number>> {
  const rows = await sql()<{ state: SaveState; n: string }>`select state, count(*) as n from saves where user_id = ${userId} group by state`;
  const out: Record<SaveState, number> = { pile: 0, got_it: 0, kept: 0, let_go: 0 };
  for (const r of rows) out[r.state] = Number(r.n);
  return out;
}

export async function nextInPile(userId: string, limit: number): Promise<(Post & { summary: string | null })[]> {
  const rows = await sql()<PostRow & { summary: string | null }>`
    select p.*, m.text as summary from saves s
    join posts p on p.id = s.post_id
    left join summaries m on m.post_id = p.id
    where s.user_id = ${userId} and s.state = 'pile'
    order by s.position limit ${limit}`;
  return rows.map((r) => ({ ...rowToPost(r), summary: r.summary }));
}

export async function keptSaves(userId: string): Promise<Post[]> {
  const rows = await sql()<PostRow>`select p.* from saves s join posts p on p.id = s.post_id
    where s.user_id = ${userId} and s.state = 'kept' order by s.position`;
  return rows.map(rowToPost);
}

// ---- summaries (shared memory)

export async function putSummary(postId: string, text: string): Promise<void> {
  await sql()`insert into summaries (post_id, text) values (${postId}, ${text}) on conflict (post_id) do nothing`;
}

// ---- own posts

export async function storeOwnPosts(userId: string, posts: Post[]): Promise<void> {
  await upsertPosts(posts);
  await sql()`delete from own_posts where user_id = ${userId}`;
  const ids = posts.map((p) => p.id);
  if (ids.length) {
    await sql()`insert into own_posts (user_id, post_id) select ${userId}, unnest(${ids}::text[]) on conflict do nothing`;
  }
}

export async function loadOwnPosts(userId: string): Promise<Post[]> {
  const rows = await sql()<PostRow>`select p.* from own_posts o join posts p on p.id = o.post_id
    where o.user_id = ${userId} order by p.created_at desc`;
  return rows.map(rowToPost);
}

// ---- progress

export interface Progress {
  step: string;
  done: number;
  total: number;
  error: string | null;
  updated_at: string;
}

export async function setProgress(userId: string, step: string, done = 0, total = 0, error: string | null = null): Promise<void> {
  await sql()`insert into progress (user_id, step, done, total, error, updated_at)
    values (${userId}, ${step}, ${done}, ${total}, ${error}, now())
    on conflict (user_id) do update set step = excluded.step, done = excluded.done, total = excluded.total,
      error = excluded.error, updated_at = now()`;
}

export async function getProgress(userId: string): Promise<Progress | null> {
  const rows = await sql()<Progress>`select step, done, total, error, updated_at from progress where user_id = ${userId}`;
  return rows[0] ?? null;
}

// ---- stories

export async function saveStory(userId: string, story: Story): Promise<void> {
  const names = story.personas.map((p) => p.name);
  await sql()`insert into stories (user_id, data, persona_names) values (${userId}, ${JSON.stringify(story)}::jsonb, ${names})
    on conflict (user_id) do update set data = excluded.data, persona_names = excluded.persona_names, created_at = now()`;
}

export async function getStory(userId: string): Promise<Story | null> {
  const rows = await sql()<{ data: Story | string }>`select data from stories where user_id = ${userId}`;
  return rows[0] ? json<Story>(rows[0].data) : null;
}

// ---- pages

export interface PageRow<T = unknown> {
  handle: string;
  user_id: string;
  theme: string;
  data: T;
  published: boolean;
  netlify_site_url: string | null;
  updated_at: string;
}

export async function getPageByUser<T>(userId: string): Promise<PageRow<T> | null> {
  const rows = await sql()<PageRow<T | string>>`select * from pages where user_id = ${userId}`;
  return rows[0] ? { ...rows[0], data: json<T>(rows[0].data) } : null;
}

export async function getPageByHandle<T>(handle: string): Promise<PageRow<T> | null> {
  const rows = await sql()<PageRow<T | string>>`select * from pages where lower(handle) = lower(${handle})`;
  return rows[0] ? { ...rows[0], data: json<T>(rows[0].data) } : null;
}

export async function putPage(userId: string, handle: string, theme: string, data: unknown): Promise<void> {
  // A handle can move to a new X account; the newest owner wins.
  await sql()`delete from pages where lower(handle) = lower(${handle}) and user_id <> ${userId}`;
  await sql()`insert into pages (handle, user_id, theme, data) values (${handle}, ${userId}, ${theme}, ${JSON.stringify(data)}::jsonb)
    on conflict (user_id) do update set handle = excluded.handle, theme = excluded.theme, data = excluded.data, updated_at = now()`;
}

export async function setPublished(userId: string, published: boolean): Promise<void> {
  await sql()`update pages set published = ${published}, updated_at = now() where user_id = ${userId}`;
}

export async function setSiteUrl(userId: string, url: string): Promise<void> {
  await sql()`update pages set netlify_site_url = ${url}, updated_at = now() where user_id = ${userId}`;
}

// ---- board

export async function boardData(): Promise<{
  people: number;
  authors: { handle: string; name: string | null; avatar: string | null; people: number }[];
  personas: { userId: string; name: string }[];
}> {
  const people = await sql()<{ n: string }>`select count(*) as n from stories`;
  const authors = await sql()<{ handle: string; name: string | null; avatar: string | null; people: string }>`
    select p.author_handle as handle, max(p.author_name) as name, max(p.author_avatar) as avatar,
      count(distinct s.user_id) as people
    from saves s join posts p on p.id = s.post_id
    where p.author_handle is not null
    group by p.author_handle
    order by people desc, handle asc
    limit 40`;
  const personas = await sql()<{ user_id: string; name: string }>`
    select user_id, unnest(persona_names) as name from stories`;
  return {
    people: Number(people[0]?.n ?? 0),
    authors: authors.map((a) => ({ ...a, people: Number(a.people) })),
    personas: personas.map((p) => ({ userId: p.user_id, name: p.name })),
  };
}
