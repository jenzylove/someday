import type { Config } from '@netlify/functions';
import { publicBoard } from '../../src/core/board';
import { env } from '../lib/env';
import { json, safely } from '../lib/http';
import { boardData } from '../lib/store';

// The Internet's Bookmarks 2026: counts across everyone, never anyone's own pile.
// Nothing shows until enough people have used the app, and no row smaller than a few people ever shows.
export default async () =>
  safely(async () => json(publicBoard(await boardData(), env.boardMinPeople, env.boardMinRow), 200, { 'cache-control': 'public, max-age=120' }));

export const config: Config = { path: '/api/board' };
