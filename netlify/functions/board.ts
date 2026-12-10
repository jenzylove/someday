import type { Config } from '@netlify/functions';
import { personaBoard } from '../../src/core/board';
import { json, safely } from '../lib/http';
import { boardData } from '../lib/store';

// The Internet's Bookmarks 2026: counts across everyone, never anyone's own pile.
export default async () =>
  safely(async () => {
    const data = await boardData();
    return json(
      { people: data.people, authors: data.authors, personas: personaBoard(data.personas, 10) },
      200,
      { 'cache-control': 'public, max-age=120' },
    );
  });

export const config: Config = { path: '/api/board' };
