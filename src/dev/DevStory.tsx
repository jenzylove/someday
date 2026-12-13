// DEV ONLY preview routes: /dev/story?s=3 and /dev/reading?step=links&done=0&total=64.
// Loaded from main.tsx behind import.meta.env.DEV, so production builds never include it.
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Reading } from '../pages/Reading';
import '../pages/app.css';
import { StoryPlayer } from '../story/StoryPlayer';
import { fixtureStory } from './fixtureStory';

export function DevStory() {
  const [q] = useSearchParams();
  const nav = useNavigate();
  return <StoryPlayer story={fixtureStory} start={Number(q.get('s') ?? 0)} onClose={() => nav('/')} />;
}

export function DevReading() {
  const [q] = useSearchParams();
  return (
    <Reading
      handle="demo"
      progress={{
        step: q.get('step') ?? 'bookmarks',
        done: Number(q.get('done') ?? 0),
        total: Number(q.get('total') ?? 0),
        error: null,
        updated_at: new Date().toISOString(),
        bookmarks: q.get('read') ? { done: Number(q.get('read')), total: Number(q.get('read')) } : undefined,
      }}
    />
  );
}
