import { requestExpandedMode } from '@devvit/web/client';
import type { MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { initialState } from '../shared/drift/engine';
import { driftLevels } from '../shared/drift/levels';
import { DriftBoard } from './drift/Board';
import './drift/drift.css';

const first = driftLevels[0];
const preview = initialState(first);

const openGame = (event: MouseEvent<HTMLButtonElement>) => {
  void requestExpandedMode(event.nativeEvent, 'game');
};

const isLocal =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1';

const Splash = () => (
  <main className="drift-splash">
    <div className="drift-aurora" aria-hidden="true">
      <span className="drift-bloom drift-bloom-a" />
      <span className="drift-bloom drift-bloom-b" />
      <span className="drift-bloom drift-bloom-c" />
      <span className="drift-ray drift-ray-a" />
      <span className="drift-ray drift-ray-b" />
      <span className="drift-grain" />
    </div>

    <section className="drift-splash-copy">
      <div className="drift-splash-brand">
        <span className="drift-mark" aria-hidden="true">
          <span />
        </span>
        <span className="drift-splash-wordmark">Zygot Drift</span>
      </div>
      <h1>
        The current
        <em>pulls you down.</em>
      </h1>
      <p className="drift-splash-lede">
        Eat every protein. Grow longer. Bridge the channel and wake the egg.
        One wrong turn is always undoable.
      </p>
      {isLocal ? (
        <a className="drift-splash-cta" href="./game.html">
          Enter the current →
        </a>
      ) : (
        <button className="drift-splash-cta" onClick={openGame}>
          Enter the current →
        </button>
      )}
      <div className="drift-splash-meta">
        <span>3 chambers</span>
        <span>Swipe / arrows</span>
        <span>No timer</span>
      </div>
    </section>

    <div className="drift-splash-visual" aria-hidden="true">
      <div className="drift-splash-board">
        <DriftBoard
          level={first}
          body={preview.body}
          fruits={preview.fruits}
          dead={null}
          won={false}
          direction="right"
        />
      </div>
    </div>
  </main>
);

createRoot(document.getElementById('root')!).render(<Splash />);
