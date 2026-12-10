import { Link } from 'react-router-dom';
import { Header } from '../components/Header';

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="page-note">
        <h1>
          Not <span className="serif">here</span>
        </h1>
        <p>That page isn't here. It may have moved, or it was never saved.</p>
        <Link to="/" className="btn">
          Back to the start
        </Link>
      </main>
    </>
  );
}
