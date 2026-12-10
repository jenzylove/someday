import type { Config } from '@netlify/functions';
import { json } from '../lib/http';
import { clearSession } from '../lib/session';

export default async () => json({ ok: true }, 200, { 'set-cookie': clearSession() });

export const config: Config = { path: '/api/auth/logout', method: 'POST' };
