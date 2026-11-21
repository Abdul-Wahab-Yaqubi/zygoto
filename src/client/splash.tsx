import './index.css';
import './fun.css';
import { useEffect, useState } from 'react';
import { requestExpandedMode } from '@devvit/web/client';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { formatDateLabel } from '../shared/daily';
import { fetchInit } from './lib/requests';

type SplashState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; init: InitResponse };

export const Splash = () => {
  const [state, setState] = useState<SplashState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    void fetchInit(null, controller.signal).then((result) => {
      if (result.kind === 'ok') setState({ kind: 'ready', init: result.value });
      else if (result.message !== 'aborted') setState({ kind: 'error' });
    });
    return () => controller.abort();
  }, []);

  const isLocal =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  const init = state.kind === 'ready' ? state.init : null;
  const meta =
    init && init.date && init.dayNumber
      ? `DAY ${init.dayNumber} · ${formatDateLabel(init.date).toUpperCase()}${
          init.puzzle ? ` · ${init.puzzle.title.toUpperCase()}` : ''
        }`
      : 'NO TIMER · UNDO ANYTIME';

  const ctaLabel =
    init && init.dayNumber ? `Play day ${init.dayNumber}` : 'Play today’s chamber';

  return (
    <main className="splash">
      <div className="splash-content">
        <div className="splash-art">
          <img
            className="splash-hero"
            src="./art/zygot-hero.jpg"
            alt="A smiling mint egg and a friendly coral sperm with a four-cell tail."
          />
        </div>
        <div className="splash-copy">
          <p className="eyebrow">A DAILY LOGIC PUZZLE</p>
          <h1>
            Guide the head.
            <br />
            <em>Leave the key behind.</em>
          </h1>
          <p>
            Your tail tip is a key that arrives three moves late. Open the
            membranes ahead, then dock head and tip at the egg.
          </p>

          {isLocal ? (
            <a className="primary" href="./game.html">
              {ctaLabel} <span aria-hidden="true">→</span>
            </a>
          ) : (
            <button
              className="primary"
              onClick={(event) =>
                void requestExpandedMode(event.nativeEvent, 'game')
              }
            >
              {ctaLabel} <span aria-hidden="true">→</span>
            </button>
          )}

          <span className="caption">{meta}</span>
          {init && init.streak > 0 ? (
            <span className="caption splash-streak">
              {init.streak}-day streak
            </span>
          ) : null}
        </div>
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<Splash />);
