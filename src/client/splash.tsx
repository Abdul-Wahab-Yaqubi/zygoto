import './index.css';
import { requestExpandedMode } from '@devvit/web/client';
import { createRoot } from 'react-dom/client';

const Diagram = () => (
  <svg
    className="splash-board"
    viewBox="0 0 200 200"
    role="img"
    aria-label="A four-cell sperm on a grid: the head sits left, the glowing tail tip trails behind, and a membrane blocks the way to an egg."
  >
    <g className="splash-grid">
      {Array.from({ length: 25 }, (_, index) => (
        <rect
          key={index}
          className="splash-cell"
          x={(index % 5) * 40}
          y={Math.floor(index / 5) * 40}
          width={40}
          height={40}
        />
      ))}
    </g>
    <g className="splash-membrane">
      <line x1={120} y1={46} x2={120} y2={82} />
      <circle cx={120} cy={64} r={9} />
      <text x={120} y={67.5}>
        A
      </text>
    </g>
    <circle className="splash-receptor" cx={60} cy={64} r={15} />
    <text className="splash-receptor-label" x={45} y={50}>
      A
    </text>
    <circle className="splash-egg" cx={160} cy={64} r={17} />
    <path className="splash-body-line" d="M40 64 L110 64 L110 120 L60 120" />
    <rect className="splash-body" x={52} y={112} width={16} height={16} rx={5} />
    <rect className="splash-body" x={100} y={112} width={16} height={16} rx={5} />
    <g transform="translate(40 64)">
      <rect className="splash-tip" x={-10} y={-10} width={20} height={20} rx={3} />
    </g>
    <circle className="splash-head" cx={40} cy={64} r={14} />
  </svg>
);

export const Splash = () => {
  const isLocal =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  return (
    <main className="splash">
      <header className="topbar splash-topbar">
        <span className="wordmark">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
          </span>
          zygot former<span className="wordmark-dot">.</span>
        </span>
        <span className="tag">RULE PROTOTYPE</span>
      </header>

      <div className="splash-content">
        <div className="splash-copy">
          <p className="eyebrow">A DAILY LOGIC PUZZLE</p>
          <h1>
            Guide the head.
            <br />
            <em>Leave the key behind.</em>
          </h1>
          <p>
            Your glowing tail tip is a key that arrives three moves late. Open
            the membranes ahead, then dock head and tip at the egg.
          </p>
          {isLocal ? (
            <a className="primary" href="./game.html">
              Play the rule demo <span aria-hidden="true">→</span>
            </a>
          ) : (
            <button
              className="primary"
              onClick={(event) =>
                void requestExpandedMode(event.nativeEvent, 'game')
              }
            >
              Play the rule demo <span aria-hidden="true">→</span>
            </button>
          )}
          <span className="caption">
            THREE SHORT LESSONS · NO TIMER · UNDO ANYTIME
          </span>
        </div>
        <div className="splash-art" aria-hidden="true">
          <Diagram />
          <span className="splash-note">
            the tip opens membrane A — eventually
          </span>
        </div>
      </div>

      <footer className="footer splash-footer">
        <span>GRAYSCALE RULE PROTOTYPE</span>
        <span>NOT FINAL ART</span>
      </footer>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<Splash />);
