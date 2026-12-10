import { Link } from 'react-router-dom';
import { Logo } from './Logo';
import './header.css';

export function Header({ signedIn, right }: { signedIn?: boolean; right?: React.ReactNode }) {
  return (
    <header className="top">
      <Logo />
      <nav>
        {right ?? (
          <>
            <Link to="/board" className="top-link">
              Board
            </Link>
            {signedIn ? (
              <Link to="/app" className="btn small">
                Your story
              </Link>
            ) : (
              <a href="/api/auth/x/start" className="btn small">
                Sign in with X
              </a>
            )}
          </>
        )}
      </nav>
    </header>
  );
}
