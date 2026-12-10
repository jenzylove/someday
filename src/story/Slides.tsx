import type { Slide, Story } from '../core/story';
import { Avatar } from '../components/Avatar';
import { PostCard } from '../components/PostCard';
import { full, hours, MONTHS, plural, short } from '../lib/format';
import { useCountUp } from '../lib/hooks';

function Count({ n }: { n: number }) {
  return <>{full(useCountUp(n))}</>;
}

export function SlideView({ slide, story, share }: { slide: Slide; story: Story; share: React.ReactNode }) {
  const s = story.saves;
  switch (slide.kind) {
    case 'count':
      return (
        <div className="sl sl-count">
          <p className="sl-kicker">Of your last {plural(s.read, 'save')}</p>
          <p className="sl-big">
            <Count n={s.thisYear} />
          </p>
          <p className="sl-line">{s.thisYear === 1 ? 'was posted' : 'were posted'} in {story.year}.</p>
          {s.capped && <p className="sl-note">We read your most recent {full(s.cap)}. Older saves stay where they are.</p>}
          {story.smallPile && <p className="sl-note">Your pile is small. Here is what's in it.</p>}
        </div>
      );
    case 'month': {
      const m = s.busiestMonth!;
      const max = Math.max(1, ...s.months.map((x) => x.count));
      return (
        <div className="sl sl-month">
          <p className="sl-kicker">Most of what you saved was posted in</p>
          <p className="sl-big">{MONTHS[m.month - 1]}</p>
          <p className="sl-line">{plural(m.count, 'save')} from that month alone.</p>
          <div className="sl-bars" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => {
              const c = s.months.find((x) => x.month === i + 1)?.count ?? 0;
              return (
                <span key={i} className={i + 1 === m.month ? 'peak' : ''} style={{ ['--h' as string]: `${(c / max) * 100}%`, animationDelay: `${i * 40}ms` }}>
                  <i>{MONTHS[i][0]}</i>
                </span>
              );
            })}
          </div>
          <p className="sl-note">Dates are when posts were written. X doesn't share when you saved them.</p>
        </div>
      );
    }
    case 'accounts':
      return (
        <div className="sl sl-accounts">
          <p className="sl-kicker">The accounts you saved most</p>
          <ol>
            {s.topAuthors.map((a, i) => (
              <li key={a.handle} style={{ animationDelay: `${i * 120}ms` }}>
                <Avatar src={a.avatar} name={a.name ?? a.handle} size={i === 0 ? 72 : 52} />
                <div>
                  <b>{a.name ?? `@${a.handle}`}</b>
                  <span>@{a.handle}</span>
                </div>
                <em>{a.count}</em>
              </li>
            ))}
          </ol>
        </div>
      );
    case 'persona': {
      const i = slide.index ?? 0;
      const p = story.personas[i];
      return (
        <div className="sl sl-persona">
          <p className="sl-kicker">
            {i === 0 ? `The ${story.personas.length === 1 ? 'person' : `${story.personas.length} people`} you tried to become` : 'And'}
          </p>
          <p className="sl-emoji">{p.emoji}</p>
          <p className="sl-name">{p.name}</p>
          <p className="sl-note">{plural(p.postIds.length, 'save')} prove it. Here are a few.</p>
          <div className="sl-proof">
            {p.proof.map((post) => (
              <PostCard key={post.id} post={post} numbers={false} clamp={3} />
            ))}
          </div>
        </div>
      );
    }
    case 'roast':
      return (
        <div className="sl sl-roast">
          <p className="sl-kicker">True facts only</p>
          <ul>
            {story.roast.map((l, i) => (
              <li key={i} style={{ animationDelay: `${i * 400}ms` }}>
                {l}
              </li>
            ))}
          </ul>
        </div>
      );
    case 'debt':
      return (
        <div className="sl sl-debt">
          {story.reading.minutes > 0 && (
            <>
              <p className="sl-kicker">Reading you owe yourself</p>
              <p className="sl-big">{hours(story.reading.minutes)}</p>
              <p className="sl-note">An estimate, from the length of each post and its link.</p>
            </>
          )}
          {story.links.total > 0 && (
            <div className="sl-links">
              <p className="sl-line">{plural(story.links.total, 'link')} inside your saves</p>
              <div className="sl-linkbar" aria-hidden="true">
                <span className="alive" style={{ flex: story.links.alive }} />
                <span className="blocked" style={{ flex: story.links.blocked }} />
                <span className="dead" style={{ flex: story.links.dead }} />
              </div>
              <ul className="mono">
                <li>
                  <i className="alive" />
                  {full(story.links.alive)} still load
                </li>
                <li>
                  <i className="dead" />
                  {full(story.links.dead)} are gone
                </li>
                <li>
                  <i className="blocked" />
                  {full(story.links.blocked)} we could not check
                </li>
              </ul>
            </div>
          )}
        </div>
      );
    case 'turn': {
      const m = story.made!;
      return (
        <div className="sl sl-turn">
          <p className="sl-kicker">Now, what you actually made</p>
          <p className="sl-big">
            <Count n={m.posts} />
          </p>
          <p className="sl-line">posts of your own in {story.year}.</p>
          <div className="sl-stats mono">
            {m.postsWithViews > 0 && (
              <span>
                {short(m.views)} views on {plural(m.postsWithViews, 'post')}
              </span>
            )}
            <span>{short(m.likes)} likes</span>
            {m.busiestMonth && <span>busiest in {MONTHS[m.busiestMonth.month - 1]}</span>}
          </div>
          {m.best && (
            <>
              <p className="sl-note">Your biggest post</p>
              <PostCard post={m.best} clamp={4} />
            </>
          )}
        </div>
      );
    }
    case 'lanes':
      return (
        <div className="sl sl-lanes">
          <p className="sl-kicker">What you post about</p>
          <ol>
            {story.lanes.map((l, i) => (
              <li key={l.name} style={{ animationDelay: `${i * 150}ms` }}>
                <b>{l.name}</b>
                <span className="mono">{plural(l.postIds.length, 'post')}</span>
              </li>
            ))}
          </ol>
        </div>
      );
    case 'share':
      return <div className="sl sl-share">{share}</div>;
  }
}
