// Runs against a real Postgres only when NETLIFY_DB_URL is set, for example:
// NETLIFY_DB_URL=postgres://user:pass@localhost/someday_test NETLIFY_DB_DRIVER=server npm test
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Story } from '../../src/core/story';
import type { Post } from '../../src/core/types';
import { sql } from './db';
import { canSpend, record } from './spend';
import * as store from './store';

const enabled = !!process.env.NETLIFY_DB_URL;

const post = (id: string, author = 'jane'): Post => ({
  id, text: `post ${id}`, createdAt: '2026-04-01T00:00:00.000Z', authorId: `a-${author}`, authorHandle: author,
  authorName: author.toUpperCase(), links: ['https://example.com/' + id],
  metrics: { likes: 1, reposts: 0, replies: 0, quotes: 0, views: null },
});

describe.skipIf(!enabled)('store against Postgres', () => {
  beforeAll(async () => {
    await sql().unsafe('drop schema public cascade; create schema public;');
    const dir = 'netlify/database/migrations';
    for (const f of readdirSync(dir).sort()) await sql().unsafe(readFileSync(`${dir}/${f}`, 'utf8'));
    await store.upsertUser({ id: 'u1', username: 'me', name: 'Me' }, 'sealed');
    await store.upsertUser({ id: 'u2', username: 'you' }, 'sealed');
  });

  it('stores a pile in order and drops saves gone from X', async () => {
    await store.storeFullPile('u1', [post('1'), post('2'), post('3')], false);
    await store.storeFullPile('u1', [post('2'), post('3')], false);
    const saves = await store.loadSaves('u1');
    expect(saves.map((s) => s.id)).toEqual(['2', '3']);
    expect(saves[0]).toMatchObject({ authorHandle: 'jane', authorName: 'JANE', links: ['https://example.com/2'], state: 'pile' });
  });

  it('puts new saves on top on refresh', async () => {
    await store.storeNewSaves('u1', [post('9')]);
    expect((await store.loadSaves('u1')).map((s) => s.id)).toEqual(['9', '2', '3']);
    expect(await store.savedIds('u1')).toEqual(new Set(['9', '2', '3']));
  });

  it('moves cards through the pile and never undoes a let go', async () => {
    await store.putSummary('2', 'A summary.');
    expect(await store.setSaveState('u1', '9', 'kept')).toBe(true);
    expect(await store.setSaveState('u1', '3', 'let_go')).toBe(true);
    const next = await store.nextInPile('u1', 5);
    expect(next.map((c) => [c.id, c.summary])).toEqual([['2', 'A summary.']]);
    expect(await store.pileCounts('u1')).toEqual({ pile: 1, got_it: 0, kept: 1, let_go: 1 });
    expect(await store.undoSave('u1', '3')).toBe(false);
    expect(await store.undoSave('u1', '9')).toBe(true);
    expect((await store.keptSaves('u1')).length).toBe(0);
  });

  it('stores stories, pages and the board', async () => {
    const story = { personas: [{ name: 'an AI founder' }] } as unknown as Story;
    await store.saveStory('u1', story);
    await store.storeFullPile('u2', [post('2'), post('7', 'bob')], false);
    await store.saveStory('u2', { personas: [{ name: 'An AI founder' }] } as unknown as Story);
    expect((await store.getStory('u1'))?.personas[0].name).toBe('an AI founder');

    await store.putPage('u1', 'Me', 'bold', { hello: 1 });
    expect(await store.getPageByHandle('me')).toMatchObject({ handle: 'Me', theme: 'bold', published: false, data: { hello: 1 } });
    await store.setPublished('u1', true);
    expect((await store.getPageByUser('u1'))?.published).toBe(true);

    const board = await store.boardData();
    expect(board.people).toBe(2);
    expect(board.authors[0]).toMatchObject({ handle: 'jane', people: 2 });
    expect(board.personas).toHaveLength(2);
  });

  it('tracks progress and spend', async () => {
    await store.setProgress('u1', 'links', 3, 10);
    expect(await store.getProgress('u1')).toMatchObject({ step: 'links', done: 3, total: 10, error: null });
    await record('ai', 9.5);
    expect(await canSpend(0.4)).toBe(true);
    expect(await canSpend(1)).toBe(false);
  });

  it('deletes a user and the post text only they had', async () => {
    await store.storeOwnPosts('u1', [post('50', 'me')]);
    await store.deleteUser('u1');
    expect(await store.getUser('u1')).toBeNull();
    const left = await sql()<{ id: string }>`select id from posts order by id`;
    expect(left.map((r) => r.id)).toEqual(['2', '7']);
  });
});
