import type { Config } from '@netlify/functions';
import { parseTheme, THEMES, type ThemeId } from '../../src/core/ai-parse';
import { pickTheme, writeBio } from '../lib/ai';
import { requireUser } from '../lib/auth';
import { fail, json, messages, readBody, safely } from '../lib/http';
import { BIO_VERSION, buildPageData, type PageData } from '../lib/page-data';
import { getPageByUser, getStory, getUser, keptSaves, putPage, setPublished } from '../lib/store';

interface Body {
  bio?: string;
  intro?: string;
  theme?: string;
  hiddenPersonas?: string[];
}

function clean(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\s+/g, ' ').trim();
  return s.length > 0 ? s.slice(0, max) : null;
}

// GET: the owner's page (draft or live). POST: build or update it. POST /publish: make it public.
export default async (req: Request) =>
  safely(async () => {
    const userId = requireUser(req);
    if (userId instanceof Response) return userId;
    const url = new URL(req.url);

    if (req.method === 'GET') {
      const page = await getPageByUser<PageData>(userId);
      return json({ page });
    }
    if (req.method !== 'POST') return fail(messages.badRequest, 405);

    if (url.pathname.endsWith('/publish')) {
      const body = await readBody<{ published?: boolean }>(req);
      const page = await getPageByUser(userId);
      if (!page) return fail(messages.notReady, 404);
      await setPublished(userId, body?.published !== false);
      return json({ ok: true, published: body?.published !== false });
    }

    const [story, user, existing, kept] = await Promise.all([
      getStory(userId),
      getUser(userId),
      getPageByUser<PageData>(userId),
      keptSaves(userId),
    ]);
    if (!story || !user) return fail(messages.notReady, 404);
    const body = (await readBody<Body>(req)) ?? {};

    // A bio from an older writer is written again unless the user is sending their own words now.
    const keepOld = existing && (existing.data.bioVersion ?? 1) >= BIO_VERSION;
    let bio = clean(body.bio, 160) ?? (keepOld ? existing.data.bio : null) ?? null;
    let intro = clean(body.intro, 400) ?? (keepOld ? existing.data.intro : null) ?? null;
    if (!bio || !intro) {
      const words = await writeBio({
        name: user.name,
        xBio: user.bio,
        personas: story.personas.map((p) => p.name),
        lanes: story.lanes.map((l) => l.name),
        topPosts: (story.made?.bangers ?? []).slice(0, 8).map((p) => ({
          text: p.text.slice(0, 400),
          views: p.metrics.views,
          likes: p.metrics.likes,
          reposts: p.metrics.reposts,
        })),
      }).catch(() => null);
      bio = bio ?? words?.bio ?? existing?.data.bio ?? user.bio ?? '';
      intro = intro ?? words?.intro ?? existing?.data.intro ?? '';
    }

    let theme: ThemeId;
    if (body.theme && (THEMES as readonly string[]).includes(body.theme)) theme = parseTheme(body.theme);
    else if (existing) theme = existing.data.theme;
    else theme = await pickTheme(story.lanes.map((l) => l.name), story.personas.map((p) => p.name)).catch(() => 'signal' as const);

    const hiddenPersonas = Array.isArray(body.hiddenPersonas)
      ? body.hiddenPersonas.filter((x): x is string => typeof x === 'string')
      : existing
        ? story.personas.map((p) => p.name).filter((n) => !existing.data.personas.some((q) => q.name === n))
        : [];

    const data = buildPageData({ story, kept, words: { bio, intro }, theme, hiddenPersonas });
    await putPage(userId, user.handle, theme, data);
    return json({ page: { ...(await getPageByUser<PageData>(userId)) } });
  });

export const config: Config = { path: ['/api/page', '/api/page/publish'] };
