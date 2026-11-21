import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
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
} from '../../shared/puzzle';
import { solve, solveFrom } from '../../shared/solver';
import { PuzzleBoard } from './PuzzleBoard';

type Feedback = { tone: 'info' | 'warn' | 'good'; text: string };

type ChamberProps = {
  puzzle: Puzzle;
  initialMoves?: readonly Direction[];
  onMovesChange?: (moves: readonly Direction[]) => void;
  onHintsUsed?: (count: number) => void;
  onSolved?: (moves: readonly Direction[]) => void;
  suppressSolved?: boolean;
  overlay?: ReactNode;
  locked?: boolean;
  allowHint?: boolean;
  showOptimal?: boolean;
};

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

type InitialState = {
  bodies: Body[];
  moves: Direction[];
  won: boolean;
};

const replayInitial = (
  puzzle: Puzzle,
  moves: readonly Direction[]
): InitialState => {
  const bodies: Body[] = [puzzle.body];
  const accepted: Direction[] = [];
  let body = puzzle.body;
  let won = false;
  for (const direction of moves) {
    const outcome = move(puzzle, body, direction);
    if (outcome.kind === 'blocked') break;
    accepted.push(direction);
    body = outcome.body;
    bodies.push(body);
    if (outcome.kind === 'won') {
      won = true;
      break;
    }
  }
  return { bodies, moves: accepted, won };
};

export const Chamber = ({
  puzzle,
  initialMoves = [],
  onMovesChange,
  onHintsUsed,
  onSolved,
  suppressSolved = false,
  overlay = null,
  locked = false,
  allowHint = true,
  showOptimal = true,
}: ChamberProps) => {
  const [session, setSession] = useState<InitialState>(() =>
    replayInitial(puzzle, initialMoves)
  );
  const [feedback, setFeedback] = useState<Feedback>({
    tone: 'info',
    text: puzzle.objective,
  });
  const [hintDirection, setHintDirection] = useState<Direction | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);

  const body = session.bodies.at(-1) ?? puzzle.body;
  const moveCount = session.moves.length;
  const optimal = solve(puzzle).moves.length;
  const solved = session.won;

  const commit = (next: InitialState) => {
    setSession(next);
    onMovesChange?.(next.moves);
  };

  const emitSolved = (moves: readonly Direction[]) => {
    if (suppressSolved) return;
    onSolved?.(moves);
  };

  const play = (direction: Direction) => {
    if (solved || locked) return;
    const outcome = move(puzzle, body, direction);
    if (outcome.kind === 'blocked') {
      setFeedback({
        tone: 'warn',
        text: blockMessage(outcome.reason, puzzle, body),
      });
      return;
    }

    const moves = [...session.moves, direction];
    const next: InitialState = {
      bodies: [...session.bodies, outcome.body],
      moves,
      won: outcome.kind === 'won',
    };
    setHintDirection(null);
    commit(next);

    if (outcome.kind === 'won') {
      setFeedback({
        tone: 'good',
        text:
          puzzle.goal.kind === 'fusion'
            ? `Docked in ${next.moves.length} moves.`
            : `Through in ${next.moves.length} moves.`,
      });
      emitSolved(moves);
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
    if (session.bodies.length <= 1) return;
    const bodies = session.bodies.slice(0, -1);
    const moves = session.moves.slice(0, -1);
    setHintDirection(null);
    commit({ bodies, moves, won: false });
    setFeedback({ tone: 'info', text: 'One move undone.' });
  };

  const restart = () => {
    setHintDirection(null);
    setHintsUsed(0);
    commit({ bodies: [puzzle.body], moves: [], won: false });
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
    setHintsUsed((count) => {
      const next = count + 1;
      onHintsUsed?.(next);
      return next;
    });
    setFeedback({
      tone: 'info',
      text: `Hint: ${DIRECTION_LABELS[direction].toLowerCase()}. The shortest route from here is ${result.moves.length} moves.`,
    });
  };

  return (
    <>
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
          {overlay}
        </div>

        <p className="feedback" data-tone={feedback.tone} aria-live="polite">
          {feedback.text}
        </p>
      </section>

      <div className="actions">
        <button onClick={undo} disabled={session.bodies.length <= 1 || solved}>
          Undo
        </button>
        <button onClick={restart}>Restart</button>
        {allowHint ? (
          <button onClick={requestHint} disabled={solved}>
            Hint
          </button>
        ) : null}
        <span className="move-count" aria-live="polite">
          {moveCount} {moveCount === 1 ? 'move' : 'moves'}
          {moveCount > 0 && showOptimal && optimal > 0 ? ` · shortest ${optimal}` : ''}
          {hintsUsed > 0 ? ' · hint used' : ''}
        </span>
      </div>

      <div className="dpad" role="group" aria-label="Direction pad">
        <button
          className="dpad-up"
          onClick={() => play('up')}
          aria-label="Move up"
          disabled={solved}
        >
          ↑
        </button>
        <button
          className="dpad-left"
          onClick={() => play('left')}
          aria-label="Move left"
          disabled={solved}
        >
          ←
        </button>
        <button
          className="dpad-down"
          onClick={() => play('down')}
          aria-label="Move down"
          disabled={solved}
        >
          ↓
        </button>
        <button
          className="dpad-right"
          onClick={() => play('right')}
          aria-label="Move right"
          disabled={solved}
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
    </>
  );
};
