import { useCallback, useEffect, useRef, useState } from 'react';
import { initialState, step } from '../../shared/drift/engine';
import { driftLevels } from '../../shared/drift/levels';
import type { Direction, DriftState } from '../../shared/drift/types';
import { DriftBoard } from './Board';
import { driftTheme } from './theme';
import './drift.css';

const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  W: 'up',
  A: 'left',
  S: 'down',
  D: 'right',
};

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });

const Arrow = ({ direction }: { direction: Direction }) => {
  const rotation: Record<Direction, number> = {
    up: 0,
    right: 90,
    down: 180,
    left: 270,
  };
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ transform: `rotate(${rotation[direction]}deg)` }}
    >
      <path
        d="M12 4.5 19 13h-4.4v6.5H9.4V13H5z"
        fill="currentColor"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
    </svg>
  );
};

const ProteinIcon = () => (
  <svg className="drift-protein-icon" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8" fill={driftTheme.protein.halo} opacity="0.2" />
    <circle cx="10" cy="10" r="5.2" fill={driftTheme.protein.core} />
    <circle cx="8.3" cy="8.3" r="1.8" fill={driftTheme.protein.light} opacity="0.9" />
    <path
      d="M12.3 4.8c1.2-1.6 2.7-1.8 3.2-1.2.4.5-.1 1.3-1.1 1.7l-1.9.8z"
      fill={driftTheme.protein.leaf}
    />
  </svg>
);

const UndoIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M9.4 7.2 5 11.6l4.4 4.4M5.4 11.6h7.8a5.4 5.4 0 0 1 0 10.8"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const RestartIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M19 8.2A8 8 0 1 0 20 14M19 4.5v4.3h-4.3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const HelpIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M9.7 9.2c.2-1.5 1.3-2.4 2.7-2.3 1.5.1 2.5 1 2.4 2.4-.1 1.5-1.6 1.9-2.4 2.6-.5.4-.6.9-.6 1.6M12.1 16.7h.01"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const DriftGame = () => {
  const [levelIndex, setLevelIndex] = useState(0);
  const level = driftLevels[levelIndex] ?? driftLevels[0];
  const [state, setState] = useState<DriftState>(() => initialState(level));
  const [history, setHistory] = useState<DriftState[]>([]);
  const [displayBody, setDisplayBody] = useState(state.body);
  const [direction, setDirection] = useState<Direction>('right');
  const [phase, setPhase] = useState<'play' | 'animating' | 'won' | 'dead'>('play');
  const [shake, setShake] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [lastAte, setLastAte] = useState(false);
  const runRef = useRef(0);
  const movingRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const timer of timersRef.current) window.clearTimeout(timer);
    timersRef.current = [];
  }, []);

  const loadLevel = useCallback(
    (index: number) => {
      clearTimers();
      runRef.current += 1;
      movingRef.current = false;
      const next = driftLevels[index] ?? driftLevels[0];
      const fresh = initialState(next);
      setLevelIndex(index);
      setState(fresh);
      setHistory([]);
      setDisplayBody(fresh.body);
      setDirection('right');
      setPhase('play');
      setHintOpen(false);
      setLastAte(false);
    },
    [clearTimers]
  );

  const move = useCallback(
    async (nextDirection: Direction) => {
      if (phase !== 'play' || movingRef.current) return;
      const result = step(level, state, nextDirection);
      if (!result.moved) {
        setShake((value) => value + 1);
        return;
      }
      const run = runRef.current + 1;
      runRef.current = run;
      movingRef.current = true;
      setDirection(nextDirection);
      setPhase('animating');
      setLastAte(result.ate);
      setHistory((entries) => [...entries, state]);

      for (const frame of result.frames) {
        if (runRef.current !== run) return;
        setDisplayBody(frame);
        await sleep(result.frames.length > 3 ? 60 : 82);
      }
      if (runRef.current !== run) return;

      movingRef.current = false;
      setState(result.state);
      setDisplayBody(result.state.body);
      if (result.state.won) {
        setPhase('won');
        return;
      }
      if (result.state.dead) {
        setPhase('dead');
        return;
      }
      setPhase('play');
    },
    [level, phase, state]
  );

  const undo = useCallback(() => {
    if (history.length === 0) return;
    clearTimers();
    runRef.current += 1;
    movingRef.current = false;
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory((entries) => entries.slice(0, -1));
    setState(previous);
    setDisplayBody(previous.body);
    setPhase('play');
    setLastAte(false);
  }, [clearTimers, history]);

  const restart = useCallback(() => {
    loadLevel(levelIndex);
  }, [levelIndex, loadLevel]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (helpOpen) {
        if (event.key === 'Escape') setHelpOpen(false);
        return;
      }
      if (event.repeat) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      const next = KEY_DIRECTIONS[event.key];
      if (!next) return;
      event.preventDefault();
      void move(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, move]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const proteins = state.fruits.length;
  const moves = state.moves + (phase === 'animating' ? 1 : 0);
  const caption =
    proteins === 0
      ? 'The egg is awake. Reach it before the current turns.'
      : lastAte
        ? 'You grew. A longer body can bridge a wider channel.'
        : history.length === 0
          ? 'Swipe, tap an arrow, or use WASD. Your body follows.'
          : 'Every protein makes you longer — and opens the egg.';

  const isLast = levelIndex === driftLevels.length - 1;

  return (
    <main className="drift-app">
      <div className="drift-aurora" aria-hidden="true">
        <span className="drift-bloom drift-bloom-a" />
        <span className="drift-bloom drift-bloom-b" />
        <span className="drift-bloom drift-bloom-c" />
        <span className="drift-ray drift-ray-a" />
        <span className="drift-ray drift-ray-b" />
        <span className="drift-grain" />
      </div>

      <header className="drift-top">
        <div className="drift-brand">
          <span className="drift-mark" aria-hidden="true">
            <span />
          </span>
          <div>
            <p className="drift-wordmark">Zygot Drift</p>
            <p className="drift-kicker">A cell in the current</p>
          </div>
        </div>
        <button
          className="drift-icon-button drift-help-button"
          onClick={() => setHelpOpen(true)}
          aria-label="How to play"
        >
          <HelpIcon />
        </button>
      </header>

      <section className="drift-titleblock">
        <p className="drift-chamber">
          CHAMBER {String(levelIndex + 1).padStart(2, '0')}
          <span> / {String(driftLevels.length).padStart(2, '0')}</span>
        </p>
        <h1>{level.title}</h1>
        <p>{level.subtitle}</p>
      </section>

      <section
        className={`drift-stage${shake % 2 === 1 ? ' is-shaken' : ''}`}
        key={`shake-${shake}`}
      >
        <div className="drift-board-wrap">
          <div className="drift-board-halo" aria-hidden="true" />
          <DriftBoard
            level={level}
            body={displayBody}
            fruits={state.fruits}
            dead={state.dead}
            won={state.won}
            direction={direction}
            onSwipe={(next) => void move(next)}
          />
          <div className="drift-board-edge" aria-hidden="true" />
        </div>
      </section>

      <p className={`drift-caption${proteins === 0 ? ' is-ready' : ''}`} role="status">
        {caption}
      </p>

      <section className="drift-deck">
        <div className="drift-stats">
          <div className="drift-stat">
            <span className="drift-stat-label">PROTEINS</span>
            <span className="drift-stat-value">
              <ProteinIcon />
              {proteins}
            </span>
          </div>
          <div className="drift-stat drift-moves">
            <span className="drift-stat-label">BEATS</span>
            <span className="drift-stat-value">{moves}</span>
          </div>
        </div>

        <div className="drift-pad" role="group" aria-label="Move the cell">
          <button
            className="drift-pad-key drift-pad-up"
            onClick={() => void move('up')}
            aria-label="Move up"
            disabled={phase !== 'play'}
          >
            <Arrow direction="up" />
          </button>
          <button
            className="drift-pad-key drift-pad-left"
            onClick={() => void move('left')}
            aria-label="Move left"
            disabled={phase !== 'play'}
          >
            <Arrow direction="left" />
          </button>
          <button
            className="drift-pad-key drift-pad-down"
            onClick={() => void move('down')}
            aria-label="Move down"
            disabled={phase !== 'play'}
          >
            <Arrow direction="down" />
          </button>
          <button
            className="drift-pad-key drift-pad-right"
            onClick={() => void move('right')}
            aria-label="Move right"
            disabled={phase !== 'play'}
          >
            <Arrow direction="right" />
          </button>
          <span className="drift-pad-core" aria-hidden="true" />
        </div>

        <div className="drift-tools">
          <button
            className="drift-tool"
            onClick={undo}
            disabled={history.length === 0 || phase === 'animating'}
            aria-label="Undo the last move"
          >
            <UndoIcon />
            <span>Undo</span>
          </button>
          <button
            className="drift-tool"
            onClick={restart}
            disabled={phase === 'animating'}
            aria-label="Restart this chamber"
          >
            <RestartIcon />
            <span>Reset</span>
          </button>
          <button
            className={`drift-tool${hintOpen ? ' is-active' : ''}`}
            onClick={() => setHintOpen((open) => !open)}
            aria-expanded={hintOpen}
            aria-label="Show a hint"
          >
            <HelpIcon />
            <span>Hint</span>
          </button>
        </div>
      </section>

      {hintOpen ? (
        <div className="drift-hint" role="status">
          <span className="drift-hint-label">A nudge</span>
          <p>{level.hint}</p>
        </div>
      ) : null}

      {phase === 'won' || phase === 'dead' ? (
        <div className="drift-overlay" role="dialog" aria-modal="true">
          <div className={`drift-sheet${phase === 'dead' ? ' is-dead' : ''}`}>
            {phase === 'won' ? (
              <>
                <p className="drift-sheet-kicker">THE EGG OPENED</p>
                <h2>
                  {isLast ? 'Every current crossed.' : 'One chamber closer.'}
                </h2>
                <p className="drift-sheet-copy">
                  {state.moves} beats · {level.title}
                </p>
                <div className="drift-sheet-actions">
                  <button
                    className="drift-primary"
                    onClick={() =>
                      isLast ? loadLevel(0) : loadLevel(levelIndex + 1)
                    }
                  >
                    {isLast ? 'Swim again' : 'Next chamber'}
                    <span aria-hidden="true">→</span>
                  </button>
                  <button className="drift-secondary" onClick={restart}>
                    Replay this one
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="drift-sheet-kicker">THE CURRENT TOOK YOU</p>
                <h2>Wrong turn, not the end.</h2>
                <p className="drift-sheet-copy">
                  The cell can always come back. Rewind the last beat or try the
                  chamber from the top.
                </p>
                <div className="drift-sheet-actions">
                  <button className="drift-primary" onClick={undo}>
                    Undo one beat
                  </button>
                  <button className="drift-secondary" onClick={restart}>
                    Restart chamber
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {helpOpen ? (
        <div
          className="drift-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drift-help-title"
        >
          <div className="drift-sheet drift-help-sheet">
            <button
              className="drift-sheet-close"
              onClick={() => setHelpOpen(false)}
              aria-label="Close the rules"
            >
              ×
            </button>
            <p className="drift-sheet-kicker">HOW TO PLAY</p>
            <h2 id="drift-help-title">Follow the current.</h2>
            <ol className="drift-rules">
              <li>
                <span>01</span>
                Swipe or press a direction. The head moves one cell and the whole
                cell follows.
              </li>
              <li>
                <span>02</span>
                Eat every glowing <strong>protein</strong>. Each one makes the
                cell longer.
              </li>
              <li>
                <span>03</span>
                The current pulls the cell down. Rest any part on tissue to hold
                your place.
              </li>
              <li>
                <span>04</span>
                A longer body can bridge wider channels and reach higher ledges.
                Touch the egg after the last protein.
              </li>
            </ol>
            <button className="drift-primary" onClick={() => setHelpOpen(false)}>
              Back to the chamber
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
};
