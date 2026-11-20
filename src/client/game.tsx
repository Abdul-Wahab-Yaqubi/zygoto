import './index.css';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createGarden,
  GardenScene,
  SEED_COUNT,
  type Controls,
  type Progress,
} from './GardenScene';

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

export const App = () => {
  const canvasHost = useRef<HTMLDivElement>(null);
  const scene = useRef<GardenScene | null>(null);
  const controls = useRef<Controls>({ left: false, right: false, jump: false });
  const [progress, setProgress] = useState<Progress>({
    seeds: 0,
    seconds: 0,
    won: false,
  });
  const [connection, setConnection] = useState('Checking Reddit connection');
  const replay = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!canvasHost.current) return;
    const garden = new GardenScene(controls.current, setProgress);
    const game = createGarden(canvasHost.current, garden);
    scene.current = garden;
    return () => {
      scene.current = null;
      game.destroy(true);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const checkConnection = async () => {
      if (
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1'
      ) {
        setConnection('Local preview · Reddit services not connected');
        return;
      }
      try {
        const response = await fetch('/api/init', {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Reddit connection unavailable');
        const data: unknown = await response.json();
        if (
          !data ||
          typeof data !== 'object' ||
          !('username' in data) ||
          typeof data.username !== 'string'
        ) {
          throw new Error('Invalid Reddit response');
        }
        setConnection(`Reddit connected · u/${data.username}`);
      } catch {
        if (!controller.signal.aborted)
          setConnection('Reddit unavailable · you can still play');
      }
    };
    void checkConnection();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (progress.won) replay.current?.focus();
  }, [progress.won]);

  const restart = () => {
    scene.current?.scene.restart();
    canvasHost.current?.focus();
  };

  const press = (
    event: PointerEvent<HTMLButtonElement>,
    action: keyof Controls
  ) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    controls.current[action] = true;
  };

  const release = (action: keyof Controls) => {
    if (action !== 'jump') controls.current[action] = false;
  };

  return (
    <main className="game-shell">
      <header className="topbar">
        <div className="wordmark" aria-label="Zygotformer">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
          </span>
          zygotformer<span className="wordmark-dot">.</span>
        </div>
        <span className="build-tag">PHASER / TEST BUILD</span>
      </header>

      <section className="game-content" aria-label="Zygotformer platform game">
        <div className="level-heading">
          <div>
            <p className="eyebrow">A SMALL BEGINNING</p>
            <h1>First steps.</h1>
            <p className="subtitle">
              Five little seeds. One big leap for a tiny life-form.
            </p>
          </div>
          <span className="level-badge">
            01<span>THE NURSERY</span>
          </span>
        </div>

        <div className="game-frame">
          <div className="hud">
            <div
              className="seed-meter"
              aria-label={`${progress.seeds} of ${SEED_COUNT} seeds collected`}
            >
              <span className="hud-label">SEEDS</span>
              <div className="seed-dots" aria-hidden="true">
                {Array.from({ length: SEED_COUNT }, (_, index) => (
                  <span
                    key={index}
                    className={
                      index < progress.seeds ? 'seed-dot collected' : 'seed-dot'
                    }
                  />
                ))}
              </div>
              <strong>
                {progress.seeds}
                <span> / {SEED_COUNT}</span>
              </strong>
            </div>
            <div className="hud-right">
              <span
                className="timer"
                aria-label={`Time ${progress.seconds} seconds`}
              >
                {formatTime(progress.seconds)}
              </span>
              <button
                className="restart-button"
                onClick={restart}
                aria-label="Restart level"
                title="Restart level"
              >
                ↻
              </button>
            </div>
          </div>

          <div className="playfield">
            <div
              className="canvas-host"
              ref={canvasHost}
              tabIndex={0}
              role="application"
              aria-label="Move with arrow keys or A and D. Jump with Space, W or Up. Collect five seeds and enter the glowing ring."
            />
            {progress.won && (
              <div className="result-overlay">
                <div
                  className="result-card"
                  role="region"
                  aria-labelledby="result-title"
                >
                  <span className="result-sprout" aria-hidden="true">
                    ✦
                  </span>
                  <p className="eyebrow">HABITAT COMPLETE</p>
                  <h2 id="result-title">Look at you grow.</h2>
                  <p>All five seeds, safely home.</p>
                  <div className="result-time">
                    {formatTime(progress.seconds)}
                    <span>YOUR TIME</span>
                  </div>
                  <button
                    className="primary-button"
                    ref={replay}
                    onClick={restart}
                  >
                    One more little adventure <span aria-hidden="true">↗</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="objective" aria-live="polite">
            <span className="status-dot" />
            {progress.won
              ? 'Nicely done. Your tiny world is a little greener.'
              : progress.seeds === SEED_COUNT
                ? 'All seeds collected! Step into the ring at the top right.'
                : 'Collect the glowing seeds, then find your way to the ring.'}
          </div>
        </div>

        <div className="controls-row">
          <div className="touch-controls" aria-label="Movement controls">
            <button
              className="control-key"
              aria-label="Move left"
              onPointerDown={(event) => press(event, 'left')}
              onPointerUp={() => release('left')}
              onPointerCancel={() => release('left')}
              onLostPointerCapture={() => release('left')}
            >
              ←
            </button>
            <button
              className="control-key"
              aria-label="Move right"
              onPointerDown={(event) => press(event, 'right')}
              onPointerUp={() => release('right')}
              onPointerCancel={() => release('right')}
              onLostPointerCapture={() => release('right')}
            >
              →
            </button>
            <button
              className="control-key jump-key"
              aria-label="Jump"
              onPointerDown={(event) => press(event, 'jump')}
              onPointerUp={() => release('jump')}
              onPointerCancel={() => release('jump')}
              onLostPointerCapture={() => release('jump')}
            >
              ↑ <span>JUMP</span>
            </button>
          </div>
          <p className="keyboard-hint">
            <kbd>←</kbd>
            <kbd>→</kbd> or <kbd>A</kbd>
            <kbd>D</kbd> to move <span className="hint-divider" />
            <kbd>SPACE</kbd> to jump
          </p>
        </div>
        <p className="gentle-note">
          Watch out for the pink thorns. No lives to lose — just try again.
        </p>
      </section>
      <footer className="game-footer">
        <span className="connection">
          <span className="status-dot" />
          {connection}
        </span>
        <span>MADE TO GROW</span>
      </footer>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
