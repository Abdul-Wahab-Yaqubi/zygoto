import './index.css';
import './fun.css';
import { useEffect, useState } from 'react';
import { requestExpandedMode } from '@devvit/web/client';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { ArrowIcon } from './components/Icons';
import { ZygoteMark } from './components/Characters';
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
  const completed = init?.progress?.completed === true;
  const hasSavedRoute = (init?.progress?.moves.length ?? 0) > 0 && !completed;
  const ctaLabel = completed
    ? 'See today’s result'
    : hasSavedRoute
      ? `Continue day ${init?.dayNumber ?? ''}`.trim()
      : init?.dayNumber
        ? `Play day ${init.dayNumber}`
        : 'Play today’s chamber';

  return (
    <main className="splash">
      <div className="splash-shell">
        <header className="splash-topbar">
          <div className="splash-brand">
            <ZygoteMark className="splash-logo" />
            <span className="splash-brand-name">Zygot Former</span>
          </div>
        </header>

        <section className="splash-hero">
          <img
            className="splash-hero-image"
            src="./art/sperm-egg-clay.jpg"
            alt="A playful clay sperm and egg, the two characters at the heart of the puzzle."
          />
          <div className="splash-hero-wash" aria-hidden="true" />
          <div className="splash-copy">
            <h1>
              <span>You did it once</span>
              <br />
              <em>Can you do it again?</em>
            </h1>
            <p className="splash-description">
              Guide the sperm to the egg, and form a zygote.
            </p>

            {isLocal ? (
              <a className="primary splash-play" href="./game.html">
                {ctaLabel} <ArrowIcon />
              </a>
            ) : (
              <button
                className="primary splash-play"
                onClick={(event) =>
                  void requestExpandedMode(event.nativeEvent, 'game')
                }
              >
                {ctaLabel} <ArrowIcon />
              </button>
            )}

            <div className="splash-under-cta">
              <span>No biology knowledge needed</span>
              {init && init.streak > 0 ? (
                <span className="splash-streak">✦ {init.streak}-day streak</span>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<Splash />);
