import { Link } from 'react-router-dom';

/** A lime tile with an ink bookmark: the one mark that never changes colour. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="mark-svg">
      <rect width="64" height="64" rx="16" fill="#c8ff2e" />
      <path d="M22 14h20a3 3 0 0 1 3 3v33l-13-8-13 8V17a3 3 0 0 1 3-3z" fill="#0d0d0d" />
      <circle cx="32" cy="27" r="5" fill="#c8ff2e" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Someday home">
      <Mark />
      <span>
        Some<span className="serif">day</span>
      </span>
    </Link>
  );
}
