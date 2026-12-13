import { Link } from 'react-router-dom';
import { Header } from '../components/Header';
import { Line, Shape } from '../story/bits';

export default function NotFound() {
  return (
    <div className="nf grain">
      <Header />
      <main className="nf-main">
        <Shape kind="burst" d={100} style={{ right: '-12vw', top: '6vh', width: 'min(60vw, 520px)', ['--a' as string]: 'var(--pink)' }} />
        <p className="kick">
          <Line d={100}>404 · never saved</Line>
        </p>
        <h1>
          <Line d={200}>Not</Line>
          <Line d={320}>
            <span className="serif">here.</span>
          </Line>
        </h1>
        <p className="nf-copy">That page isn't here. It may have moved, or it was never saved.</p>
        <Link to="/" className="btn nf-btn">
          Back to the start <span aria-hidden="true">→</span>
        </Link>
      </main>
    </div>
  );
}
