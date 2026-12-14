import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mark } from '../components/Logo';
import type { Story } from '../core/story';
import { get } from '../lib/api';
import { StoryPlayer } from '../story/StoryPlayer';

// One real story, replayed read only: the owner's own 2026, shown only while their page is published.
export default function Real() {
  const nav = useNavigate();
  const [story, setStory] = useState<Story | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    get<{ story: Story }>('/api/showcase').then(
      (r) => setStory(r.story),
      () => setMissing(true),
    );
  }, []);

  if (missing)
    return (
      <main className="page-note">
        <Mark size={48} />
        <h1>
          Nothing to <span className="serif">replay</span> yet
        </h1>
        <p>The real example is private right now. Sign in to see your own.</p>
        <a className="btn mark" href="/api/auth/x/start">
          Sign in with X
        </a>
      </main>
    );
  if (!story) return <div className="page-note" aria-busy="true" />;
  return <StoryPlayer story={story} live={false} label={`@${story.user.handle}'s real ${story.year}, shared by its owner`} onClose={() => nav('/')} />;
}

