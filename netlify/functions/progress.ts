import type { Config } from '@netlify/functions';
import { requireUser } from '../lib/auth';
import { json, safely } from '../lib/http';
import { getProgress } from '../lib/store';

export default async (req: Request) =>
  safely(async () => {
    const id = requireUser(req);
    if (id instanceof Response) return id;
    return json({ progress: await getProgress(id) });
  });

export const config: Config = { path: '/api/progress' };
