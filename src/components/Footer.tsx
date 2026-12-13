import { Link } from 'react-router-dom';
import { Mark } from './Logo';
import './footer.css';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="sf-top">
        <div className="sf-brand">
          <Mark size={36} />
          <p>
            Your bookmarks know who you wanted to become. <span className="serif">Someday</span> shows you, then helps you
            clear the pile.
          </p>
        </div>
        <nav className="sf-cols" aria-label="Footer">
          <div>
            <h4>Product</h4>
            <Link to="/#shows">What it shows you</Link>
            <Link to="/#how">How it works</Link>
            <Link to="/#portfolio">The portfolio</Link>
            <Link to="/board">The board</Link>
          </div>
          <div>
            <h4>Trust</h4>
            <Link to="/#privacy">What we store</Link>
            <Link to="/#netlify">Built on Netlify</Link>
            <Link to="/#faq">Questions</Link>
          </div>
          <div>
            <h4>Yours</h4>
            <a href="/api/auth/x/start">Sign in with X</a>
            <Link to="/app">Your story</Link>
            <Link to="/clear">Clear your pile</Link>
          </div>
        </nav>
      </div>
      <div className="sf-word" aria-hidden="true">
        some<span className="serif">day</span>
      </div>
      <p className="sf-small">
        Not made by or with X Corp. Every number is read from X or counted by code. Made for Netlify Unwrapped 2026.
      </p>
    </footer>
  );
}
