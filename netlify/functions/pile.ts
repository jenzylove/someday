import type { Config, Context } from '@netlify/functions';
import type { SaveState } from '../../src/core/types';
import { summarise } from '../lib/ai';
import { requireUser } from '../lib/auth';
import { fail, json, messages, readBody, safely } from '../lib/http';
import { BudgetError, forUser, UserCapError } from '../lib/spend';
import { nextInPile, pileCounts, putSummary, setSaveState, undoSave } from '../lib/store';
import { removeBookmark, XError } from '../lib/x-api';

const BATCH = 6;

async function next(userId: string) {
  const cards = await nextInPile(userId, BATCH);
  // Write the missing summaries once; every later user who saved the same post reuses them.
  await Promise.all(
    cards
      .filter((c) => !c.summary)
      .map(async (c) => {
        try {
          const s = await summarise(c);
          if (s) {
            c.summary = s;
            await putSummary(c.id, s);
          }
        } catch (err) {
          if (!(err instanceof BudgetError)) console.error('summary', err);
        }
      }),
  );
  return json({ cards, counts: await pileCounts(userId) });
}

const ACTIONS: Record<string, SaveState> = { got_it: 'got_it', kept: 'kept', let_go: 'let_go', undo: 'pile' };

export default async (req: Request, context: Context) =>
  safely(async () => {
    const userId = requireUser(req);
    if (userId instanceof Response) return userId;
    if (req.method === 'GET') return forUser(userId, () => next(userId));
    if (req.method !== 'POST') return fail(messages.badRequest, 405);

    const postId = context.params.postId;
    const body = await readBody<{ action?: string }>(req);
    const state = body?.action ? ACTIONS[body.action] : undefined;
    if (!postId || !state) return fail(messages.badRequest, 400);

    if (state === 'let_go') {
      try {
        const gone = await forUser(userId, () => removeBookmark(userId, postId));
        if (!gone) return fail(messages.xDown, 502);
      } catch (err) {
        if (err instanceof UserCapError) return fail(messages.userCap, 429);
        if (err instanceof BudgetError) return fail(messages.full, 429);
        if (err instanceof XError) return fail(messages.xDown, 502);
        throw err;
      }
    }
    const ok = body?.action === 'undo' ? await undoSave(userId, postId) : await setSaveState(userId, postId, state);
    if (!ok) return fail(messages.notFound, 404);
    return json({ ok: true, counts: await pileCounts(userId) });
  });

export const config: Config = { path: ['/api/pile', '/api/pile/:postId'] };
