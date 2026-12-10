-- People who signed in with X
create table users (
  id text primary key,              -- X user id
  handle text not null,
  name text,
  avatar_url text,
  bio text,                         -- their X bio, used only to write the portfolio words
  tokens_enc text,                  -- X tokens, encrypted with TOKEN_SECRET
  created_at timestamptz not null default now(),
  last_read_at timestamptz
);
create index users_handle_idx on users (lower(handle));

-- Shared post memory: one row per X post, reused across users
create table posts (
  id text primary key,
  author_id text,
  author_handle text,
  author_name text,
  author_avatar text,
  text text not null default '',
  created_at timestamptz,
  links jsonb not null default '[]',
  metrics jsonb not null default '{}',
  seen_at timestamptz not null default now()
);

-- A user's bookmark pile, in the order X returned it (most recent save first)
create table saves (
  user_id text not null references users(id) on delete cascade,
  post_id text not null references posts(id),
  position int not null,
  state text not null default 'pile' check (state in ('pile', 'got_it', 'kept', 'let_go')),
  updated_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index saves_user_state_idx on saves (user_id, state, position);

-- The user's own posts this year
create table own_posts (
  user_id text not null references users(id) on delete cascade,
  post_id text not null references posts(id),
  primary key (user_id, post_id)
);

-- Two line summaries, written once per post and reused for everyone
create table summaries (
  post_id text primary key references posts(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);

-- Link check results, shared across users
create table link_checks (
  url text primary key,
  status text not null check (status in ('alive', 'dead', 'blocked')),
  checked_at timestamptz not null default now()
);

-- The finished story for each user
create table stories (
  user_id text primary key references users(id) on delete cascade,
  data jsonb not null,
  persona_names text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Portfolio pages, served from the database at /u/:handle
create table pages (
  handle text primary key,
  user_id text not null unique references users(id) on delete cascade,
  theme text not null default 'signal',
  data jsonb not null,
  published boolean not null default false,
  netlify_site_url text,
  updated_at timestamptz not null default now()
);

-- Live progress of a read, polled by the app
create table progress (
  user_id text primary key references users(id) on delete cascade,
  step text not null,
  done int not null default 0,
  total int not null default 0,
  error text,
  updated_at timestamptz not null default now()
);

-- What paid calls cost each day, so the app can stop before the budget runs out
create table spend (
  day date not null,
  kind text not null check (kind in ('x_read', 'x_write', 'apify', 'ai')),
  usd numeric not null default 0,
  primary key (day, kind)
);
