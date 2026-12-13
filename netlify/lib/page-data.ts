import { preview, type PostPreview, type Story } from '../../src/core/story';
import type { ThemeId } from '../../src/core/ai-parse';
import type { Post } from '../../src/core/types';

/** Bump when the bio writer improves, so pages with an older generated bio get a new one. */
export const BIO_VERSION = 3;

export interface PageData {
  year: number;
  handle: string;
  name: string | null;
  avatar: string | null;
  bio: string;
  intro: string;
  /** Which bio writer made the words. Older generated bios are written again; edited ones are kept. */
  bioVersion?: number;
  theme: ThemeId;
  personas: { name: string; emoji: string; saves: number }[];
  bangers: PostPreview[];
  lanes: { name: string; posts: number; proof: PostPreview[] }[];
  numbers: {
    posts: number;
    views: number;
    postsWithViews: number;
    likes: number;
    bestMonth: number | null;
  } | null;
  readingList: PostPreview[];
  /** Which story this page was built from. A newer story rebuilds the page. */
  storyAt?: string | null;
  /** Persona names the user chose to hide. */
  hiddenPersonas?: string[];
}

/** Everything on the page comes from the stored story, the kept list, or words the user approved. */
export function buildPageData(input: {
  story: Story;
  kept: Post[];
  words: { bio: string; intro: string };
  theme: ThemeId;
  hiddenPersonas: string[];
}): PageData {
  const { story } = input;
  const hidden = new Set(input.hiddenPersonas);
  return {
    year: story.year,
    handle: story.user.handle,
    name: story.user.name,
    avatar: story.user.avatar,
    bio: input.words.bio,
    intro: input.words.intro,
    bioVersion: BIO_VERSION,
    theme: input.theme,
    personas: story.personas
      .filter((p) => !hidden.has(p.name))
      .map((p) => ({ name: p.name, emoji: p.emoji, saves: p.postIds.length })),
    bangers: story.made?.bangers ?? [],
    lanes: story.lanes.map((l) => ({ name: l.name, posts: l.postIds.length, proof: l.proof })),
    numbers: story.made
      ? {
          posts: story.made.posts,
          views: story.made.views,
          postsWithViews: story.made.postsWithViews,
          likes: story.made.likes,
          bestMonth: story.made.busiestMonth?.month ?? null,
        }
      : null,
    readingList: input.kept.slice(0, 12).map(preview),
    storyAt: storyStamp(story),
    hiddenPersonas: input.hiddenPersonas,
  };
}

/** A stamp for the story a page was built from. */
export function storyStamp(story: Story): string | null {
  return story.readAt ?? story.ownRead?.at ?? null;
}
