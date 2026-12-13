import { runRead } from '../lib/read';
import { userIdFrom } from '../lib/session';
import { getProgress } from '../lib/store';

// Background function: Netlify answers 202 straight away and lets this run for up to 15 minutes.
// The app calls it at /.netlify/functions/read-background and polls /api/progress.
export default async (req: Request) => {
  if (req.method !== 'POST') return;
  const userId = userIdFrom(req);
  if (!userId) return;
  const mode = new URL(req.url).searchParams.get('mode') === 'refresh' ? 'refresh' : 'full';
  const current = await getProgress(userId);
  const running =
    current && !['done', 'error', 'queued'].includes(current.step) && Date.now() - new Date(current.updated_at).getTime() < 3 * 60_000;
  if (running) return;
  await runRead(userId, mode);
};
