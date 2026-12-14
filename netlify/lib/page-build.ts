import { parseTheme, THEMES, type ThemeId } from '../../src/core/ai-parse';
import { pickTheme, writeBio } from './ai';
import { BIO_VERSION, buildPageData, storyStamp, type PageData } from './page-data';
import { forUser } from './spend';
import { getPageByUser, getStory, getUser, keptSaves, putPage, type PageRow } from './store';

export interface PageEdits {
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

/** Build or update a user's page from their latest story, keeping their own words, theme and hidden personas. */
export function savePage(userId: string, body: PageEdits = {}): Promise<PageRow<PageData> | null> {
  return forUser(userId, () => buildPage(userId, body));
}

async function buildPage(userId: string, body: PageEdits): Promise<PageRow<PageData> | null> {
  const [story, user, existing, kept] = await Promise.all([
    getStory(userId),
    getUser(userId),
    getPageByUser<PageData>(userId),
    keptSaves(userId),
  ]);
  if (!story || !user) return null;

  // A bio from an older writer is written again unless the user is sending their own words now.
  const keepOld = existing && (existing.data.bioVersion ?? 1) >= BIO_VERSION;
  let bio = clean(body.bio, 160) ?? (keepOld ? existing.data.bio : null) ?? null;
  let intro = clean(body.intro, 400) ?? (keepOld ? existing.data.intro : null) ?? null;
  if (!bio || !intro) {
    const words = await writeBio({
      name: user.name,
      xBio: null,
      personas: story.personas.map((p) => p.name),
      lanes: story.lanes.map((l) => l.name),
      topPosts: (story.made?.bangers ?? []).slice(0, 8).map((p) => ({
        text: p.text.slice(0, 400),
        views: p.metrics.views,
        likes: p.metrics.likes,
        reposts: p.metrics.reposts,
      })),
    }).catch(() => null);
    // Never fall back to the X bio: it is contact lines and tags, not a headline.
    bio = bio ?? words?.bio ?? (keepOld ? existing?.data.bio : null) ?? '';
    intro = intro ?? words?.intro ?? (keepOld ? existing?.data.intro : null) ?? '';
  }

  let theme: ThemeId;
  if (body.theme && (THEMES as readonly string[]).includes(body.theme)) theme = parseTheme(body.theme);
  else if (existing) theme = existing.data.theme;
  else theme = await pickTheme(story.lanes.map((l) => l.name), story.personas.map((p) => p.name)).catch(() => 'signal' as const);

  const hiddenPersonas = Array.isArray(body.hiddenPersonas)
    ? body.hiddenPersonas.filter((x): x is string => typeof x === 'string')
    : (existing?.data.hiddenPersonas ?? []); // personas change between reads, so only names the user hid are kept

  const data = buildPageData({ story, kept, words: { bio, intro }, theme, hiddenPersonas });
  await putPage(userId, user.handle, theme, data);
  return getPageByUser<PageData>(userId);
}

/** Rebuild the page when the story behind it is newer, so numbers never lag the story. Never throws. */
export async function refreshIfStale(userId: string, page: PageRow<PageData> | null): Promise<PageRow<PageData> | null> {
  if (!page) return page;
  try {
    const story = await getStory(userId);
    if (!story) return page;
    const stale = page.data.storyAt !== storyStamp(story) || (page.data.bioVersion ?? 1) < BIO_VERSION;
    if (!stale) return page;
    return (await savePage(userId)) ?? page;
  } catch (err) {
    console.error('page refresh', err);
    return page;
  }
}
