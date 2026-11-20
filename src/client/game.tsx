import './index.css';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { PuzzleBoard } from './components/PuzzleBoard';
import {
  DIRECTION_LABELS,
  cellLabel,
  headOf,
  move,
  openMarkers,
  sameCell,
  step,
  tipOf,
  type BlockReason,
  type Body,
  type Cell,
  type Direction,
  type Puzzle,
} from '../shared/puzzle';
import { solve, solveFrom } from '../shared/solver';
import { teachingPuzzles } from '../shared/teaching';

type Feedback = { tone: 'info' | 'warn' | 'good'; text: string };

const KEY_DIRECTIONS: Record<string, Direction | undefined> = {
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

const dockLabel = (puzzle: Puzzle): string | null =>
  puzzle.goal.kind === 'fusion' ? cellLabel(puzzle.goal.dock) : null;

const blockMessage = (
  reason: BlockReason,
  puzzle: Puzzle,
  body: Body
): string => {
  const tip = tipOf(body);
  switch (reason.kind) {
    case 'out-of-bounds':
      return 'Blocked — that is the edge of the chamber.';
    case 'wall':
      return 'Blocked — a wall.';
    case 'body':
      return 'Blocked — the body is in the way. Only the cell your tail tip is leaving frees up.';
    case 'membrane':
      return `Blocked — membrane ${reason.markers.join('/')} is closed. The head is at ${cellLabel(
        headOf(body)
      )} and the tip is at ${cellLabel(
        tip
      )}. Only the tail tip opens a membrane, and only once it arrives.`;
    case 'egg-not-docked':
      return `Blocked — the egg only accepts a simultaneous dock. Your tip is at ${cellLabel(
        tip
      )}; the dock is at ${dockLabel(puzzle) ?? '?'}.`;
  }
};

const gateSummary = (puzzle: Puzzle, body: Body): string => {
  if (puzzle.receptors.length === 0) return 'none';
  const open = openMarkers(puzzle, tipOf(body));
  return puzzle.receptors
    .map(
      (receptor) =>
        `${receptor.marker} ${open.includes(receptor.marker) ? 'open' : 'closed'}`
    )
    .join(' · ');
};

const arrivalMessage = (puzzle: Puzzle, body: Body): string | null => {
  const open = openMarkers(puzzle, tipOf(body));
  if (open.length === 0) return null;
  return `Tip is on receptor ${open.join('/')}. Membrane ${open.join('/')} is open now — the head still has to get there.`;
};

export const App = () => {
  const [lessonIndex, setLessonIndex] = useState(0);
  const [history, setHistory] = useState<readonly Body[]>([
    teachingPuzzles[0].body,
  ]);
  const [feedback, setFeedback] = useState<Feedback>({
    tone: 'info',
    text: teachingPuzzles[0].objective,
  });
  const [bestMoves, setBestMoves] = useState<Record<string, number>>({});
  const [hintDirection, setHintDirection] = useState<Direction | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);

  const puzzle = teachingPuzzles[lessonIndex] ?? teachingPuzzles[0];
  const body = history.at(-1) ?? puzzle.body;
  const moveCount = history.length - 1;
  const optimal = useMemo(() => solve(puzzle).moves.length, [puzzle]);
  const best = bestMoves[puzzle.id];
  const showWin = best !== undefined && best === moveCount;

  const openLesson = (index: number) => {
    const next = teachingPuzzles[index] ?? teachingPuzzles[0];
    setLessonIndex(index);
    setHistory([next.body]);
    setFeedback({ tone: 'info', text: next.objective });
    setHintDirection(null);
    setHintsUsed(0);
  };

  const play = (direction: Direction) => {
    if (showWin) return;
    const outcome = move(puzzle, body, direction);

    if (outcome.kind === 'blocked') {
      setFeedback({
        tone: 'warn',
        text: blockMessage(outcome.reason, puzzle, body),
      });
      return;
    }

    setHintDirection(null);
    setHistory((previous) => [...previous, outcome.body]);

    if (outcome.kind === 'won') {
      const total = moveCount + 1;
      setBestMoves((previous) =>
        previous[puzzle.id] === undefined
          ? { ...previous, [puzzle.id]: total }
          : previous
      );
      setFeedback({
        tone: 'good',
        text:
          puzzle.goal.kind === 'fusion'
            ? `Docked in ${total} moves.`
            : `Through in ${total} moves.`,
      });
      return;
    }

    const arrival = arrivalMessage(puzzle, outcome.body);
    setFeedback({
      tone: 'info',
      text:
        arrival ??
        `Head at ${cellLabel(headOf(outcome.body))} · tip at ${cellLabel(
          tipOf(outcome.body)
        )}. The tip is three cells behind.`,
    });
  };

  const pickCell = (cell: Cell) => {
    boardRef.current?.focus();
    const head = headOf(body);
    const direction = (['up', 'left', 'down', 'right'] as const).find(
      (candidate) => sameCell(step(head, candidate), cell)
    );
    if (!direction) {
      setFeedback({
        tone: 'warn',
        text: 'Pick a cell next to the head, or use the arrows.',
      });
      return;
    }
    play(direction);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.repeat) return;
    const direction = KEY_DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    play(direction);
  };

  const undo = () => {
    if (history.length <= 1) return;
    setHistory((previous) => previous.slice(0, -1));
    setHintDirection(null);
    setFeedback({ tone: 'info', text: 'One move undone.' });
  };

  const restart = () => {
    setHistory([puzzle.body]);
    setHintDirection(null);
    setHintsUsed(0);
    setFeedback({ tone: 'info', text: 'Restarted. No penalty.' });
  };

  const requestHint = () => {
    const result = solveFrom(puzzle, body);
    const direction = result.moves[0];
    if (!result.solved || !direction) {
      setFeedback({
        tone: 'warn',
        text: 'No route to the goal from here. Undo a move or restart.',
      });
      return;
    }
    setHintDirection(direction);
    setHintsUsed((count) => count + 1);
    setFeedback({
      tone: 'info',
      text: `Hint: ${DIRECTION_LABELS[direction].toLowerCase()}. The shortest route from here is ${result.moves.length} moves.`,
    });
  };

  const nextLesson = () => {
    openLesson(Math.min(lessonIndex + 1, teachingPuzzles.length - 1));
  };

  const replayLessons = () => {
    setBestMoves({});
    openLesson(0);
  };

  return (
    <main className="page">
      <header className="topbar">
        <span className="wordmark">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
          </span>
          zygot former<span className="wordmark-dot">.</span>
        </span>
        <span className="tag">RULE PROTOTYPE</span>
      </header>

      <section className="lesson">
        <div className="lesson-meta">
          <span>
            LESSON {lessonIndex + 1} / {teachingPuzzles.length}
          </span>
          <span className="lesson-meta-lesson">{puzzle.lesson}</span>
        </div>
        <h1>{puzzle.title}</h1>
        <p className="objective">{puzzle.objective}</p>
      </section>

      <section className="frame">
        <div className="readout">
          <span>HEAD {cellLabel(headOf(body))}</span>
          <span>TIP {cellLabel(tipOf(body))}</span>
          <span className="readout-gates">
            GATES {gateSummary(puzzle, body)}
          </span>
        </div>

        <div
          className="board-wrap"
          ref={boardRef}
          tabIndex={0}
          role="application"
          aria-label="Puzzle board. Arrow keys or W A S D move the head. You can also tap a cell next to the head."
          onKeyDown={onKeyDown}
        >
          <PuzzleBoard
            puzzle={puzzle}
            body={body}
            hintDirection={hintDirection}
            onPick={pickCell}
          />
          {showWin && (
            <div className="win" role="region" aria-labelledby="win-title">
              <p className="win-kicker">
                {puzzle.goal.kind === 'fusion' ? 'ZYGOTE FORMED' : 'THROUGH'}
              </p>
              <h2 id="win-title">
                {puzzle.goal.kind === 'fusion' ? 'Docked.' : 'Cleared.'}
              </h2>
              <p className="win-stats">
                {moveCount} moves · shortest {optimal}
                {hintsUsed > 0 ? ' · hint used' : ''}
              </p>
              {lessonIndex < teachingPuzzles.length - 1 ? (
                <button className="primary" onClick={nextLesson}>
                  Next lesson <span aria-hidden="true">→</span>
                </button>
              ) : (
                <>
                  <p className="win-copy">
                    That is the whole rule: the tail tip is your key, three
                    moves behind.
                  </p>
                  <button className="primary" onClick={replayLessons}>
                    Replay the lessons <span aria-hidden="true">↺</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <p className="feedback" data-tone={feedback.tone} aria-live="polite">
          {feedback.text}
        </p>
      </section>

      <div className="actions">
        <button onClick={undo} disabled={history.length <= 1}>
          Undo
        </button>
        <button onClick={restart}>Restart</button>
        <button onClick={requestHint}>Hint</button>
        <span className="move-count" aria-live="polite">
          {moveCount} {moveCount === 1 ? 'move' : 'moves'}
        </span>
      </div>

      <div className="dpad" role="group" aria-label="Direction pad">
        <button
          className="dpad-up"
          onClick={() => play('up')}
          aria-label="Move up"
        >
          ↑
        </button>
        <button
          className="dpad-left"
          onClick={() => play('left')}
          aria-label="Move left"
        >
          ←
        </button>
        <button
          className="dpad-down"
          onClick={() => play('down')}
          aria-label="Move down"
        >
          ↓
        </button>
        <button
          className="dpad-right"
          onClick={() => play('right')}
          aria-label="Move right"
        >
          →
        </button>
      </div>

      <div className="legend">
        <span>
          <i className="glyph glyph-head" aria-hidden="true" /> head
        </span>
        <span>
          <i className="glyph glyph-body" aria-hidden="true" /> body
        </span>
        <span>
          <i className="glyph glyph-tip" aria-hidden="true" /> tail tip
        </span>
        <span>
          <i className="glyph glyph-receptor" aria-hidden="true" /> receptor
        </span>
        <span>
          <i className="glyph glyph-gate" aria-hidden="true" /> membrane
        </span>
        <span>
          <i className="glyph glyph-dock" aria-hidden="true" /> dock
        </span>
      </div>

      {lessonIndex < teachingPuzzles.length - 1 && !showWin && (
        <button className="skip" onClick={nextLesson}>
          Skip this lesson
        </button>
      )}

      <footer className="footer">
        <span>GRAYSCALE RULE PROTOTYPE · RULES v0</span>
        <span>NO TIMER · NO LIVES · UNDO ANYTIME</span>
      </footer>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
