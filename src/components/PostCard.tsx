import type { PostPreview } from '../core/story';
import { short } from '../lib/format';
import { Avatar } from './Avatar';
import './post-card.css';

export function PostCard({ post, numbers = true, clamp }: { post: PostPreview; numbers?: boolean; clamp?: number }) {
  const who = post.authorHandle ? `@${post.authorHandle}` : 'someone';
  const body = (
    <>
      <header>
        <Avatar src={post.authorAvatar} name={post.authorName ?? who} size={28} />
        <span className="pc-name">{post.authorName ?? who}</span>
        {post.authorName && <span className="pc-handle">{who}</span>}
      </header>
      <p style={clamp ? { WebkitLineClamp: clamp, display: '-webkit-box', WebkitBoxOrient: 'vertical', overflow: 'hidden' } : undefined}>
        {post.text}
      </p>
      {numbers && (
        <footer className="mono">
          <span>{short(post.metrics.likes)} likes</span>
          <span>{short(post.metrics.reposts)} reposts</span>
          {post.metrics.views !== null && <span>{short(post.metrics.views)} views</span>}
        </footer>
      )}
    </>
  );
  return post.url ? (
    <a className="post-card" href={post.url} target="_blank" rel="noopener noreferrer">
      {body}
    </a>
  ) : (
    <div className="post-card">{body}</div>
  );
}
