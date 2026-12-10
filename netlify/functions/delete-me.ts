import type { Config } from '@netlify/functions';
import { requireUser } from '../lib/auth';
import { json, safely } from '../lib/http';
import { clearSession } from '../lib/session';
import { deleteUser } from '../lib/store';

// Removes the user, their pile, story, page and progress. Shared post text stays only if someone else saved it too.
export default async (req: Request) =>
  safely(async () => {
    const id = requireUser(req);
    if (id instanceof Response) return id;
    await deleteUser(id);
    return json({ ok: true }, 200, { 'set-cookie': clearSession() });
  });

export const config: Config = { path: '/api/delete-me', method: 'POST' };
