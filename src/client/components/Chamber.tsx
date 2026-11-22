import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from 'react';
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
  type Marker,
  type Puzzle,
} from '../../shared/puzzle';
import { solve, solveFrom } from '../../shared/solver';
import { markerName, type EggMood } from '../lib/characters';
import {
  DownIcon,
  HintIcon,
  LeftIcon,
  RightIcon,
  UndoIcon,
  UpIcon,
} from './Icons';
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
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
};

const FUSION_MS = 1650;

const dockLabel = (puzzle: Puzzle): string | null =>
  puzzle.goal.kind === 'fusion' ? cellLabel(puzzle.goal.dock) : null;

const colourList = (markers: readonly ('A' | 'B' | 'C')[]): string =>
  markers.map(markerName).join('/');

const blockMessage = (
  reason: BlockReason,
  puzzle: Puzzle,
  body: Body
): string => {
  const tip = tipOf(body);
  switch (reason.kind) {
    case 'out-of-bounds':
      return 'That is the edge of the chamber.';
    case 'wall':
      return 'A wall is in the way.';
    case 'body':
      return 'The body is in the way — only the cell the tip leaves frees up.';
    case 'membrane':
      return `Tail tip at ${cellLabel(
        tip
      )}. Put it on the ${colourList(
        reason.markers
      )} receptor to open this membrane.`;
    case 'egg-not-docked':
      return `The egg needs a simultaneous dock. Your tip is at ${cellLabel(
        tip
      )}; the dock is at ${dockLabel(puzzle) ?? '?'}.`;
  }
};

const arrivalMessage = (puzzle: Puzzle, body: Body): string | null => {
  const open = openMarkers(puzzle, tipOf(body));
  if (open.length === 0) return null;
  return `Tip on the ${colourList(open)} receptor — the ${colourList(
    open
  )} membrane is open now. Get the head there.`;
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

const facingOf = (body: Body): Direction => {
  const dx = body[0].x - body[1].x;
  const dy = body[0].y - body[1].y;
  if (dx === 1) return 'right';
  if (dx === -1) return 'left';
  if (dy === 1) return 'down';
  return 'up';
};

const SWIPE_MIN = 22;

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
    text: 'Arrow keys, WASD or swipe. The tip opens a gate three moves after the head passes the receptor.',
  });
  const [hintDirection, setHintDirection] = useState<Direction | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [blockedPulse, setBlockedPulse] = useState(0);
  const [blockedCell, setBlockedCell] = useState<Cell | null>(null);
  const [blockedMarkers, setBlockedMarkers] = useState<readonly Marker[]>([]);
  const [fusing, setFusing] = useState(false);
  const [fusionFrom, setFusionFrom] = useState<Cell | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const swipedAt = useRef(0);
  const onSolvedRef = useRef(onSolved);
  useEffect(() => {
    onSolvedRef.current = onSolved;
  }, [onSolved]);

  const body = session.bodies.at(-1) ?? puzzle.body;
  const moveCount = session.moves.length;
  const optimal = useMemo(() => solve(puzzle).moves.length, [puzzle]);
  const solved = session.won;
  const openNow = openMarkers(puzzle, tipOf(body));
  const mood: EggMood = solved
    ? 'happy'
    : blockedPulse > 0
      ? 'blocked'
      : openNow.length > 0
        ? 'waiting'
        : 'idle';

  useEffect(() => {
    if (blockedPulse === 0) return;
    const timer = window.setTimeout(() => {
      setBlockedPulse(0);
      setBlockedCell(null);
      setBlockedMarkers([]);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [blockedPulse]);

  const commit = (next: InitialState) => {
    setSession(next);
    onMovesChange?.(next.moves);
  };

  const play = (direction: Direction) => {
    if (session.won || locked) return;
    const outcome = move(puzzle, body, direction);
    if (outcome.kind === 'blocked') {
      const target = step(headOf(body), direction);
      setBlockedCell(target);
      setBlockedMarkers(
        outcome.reason.kind === 'membrane' ? outcome.reason.markers : []
      );
      setBlockedPulse((pulse) => pulse + 1);
      setFeedback({
        tone: 'warn',
        text: blockMessage(outcome.reason, puzzle, body),
      });
      return;
    }

    setBlockedPulse(0);
    setBlockedCell(null);
    setBlockedMarkers([]);
    const moves = [...session.moves, direction];
    const next: InitialState = {
      bodies: [...session.bodies, outcome.body],
      moves,
      won: outcome.kind === 'won',
    };
    setHintDirection(null);
    commit(next);

    if (outcome.kind === 'won') {
      setFusing(true);
      setFusionFrom(headOf(body));
      setFeedback({
        tone: 'good',
        text:
          puzzle.goal.kind === 'fusion'
            ? `Docked in ${next.moves.length} moves.`
            : `Through in ${next.moves.length} moves.`,
      });
      return;
    }

    const arrival = arrivalMessage(puzzle, outcome.body);
    setFeedback({
      tone: 'info',
      text:
        arrival ??
        `Head ${cellLabel(headOf(outcome.body))} · tip ${cellLabel(
          tipOf(outcome.body)
        )}. The tip trails three cells behind.`,
    });
  };

  // A window-level listener keeps the keyboard working before the board has
  // been clicked or tapped, which is the usual first thing a desktop player
  // tries. The board's own handler is gone so a focused board cannot move twice.
  const playRef = useRef(play);
  useEffect(() => {
    playRef.current = play;
  });

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const direction = KEY_DIRECTIONS[event.key.toLowerCase()];
      if (!direction) return;
      event.preventDefault();
      playRef.current(direction);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Let the head swim into the egg and become a zygote before the result sheet
  // opens. `onSolved` is what the parent uses to show the result.
  useEffect(() => {
    if (!session.won || suppressSolved) return;
    const moves = session.moves;
    const timer = window.setTimeout(() => {
      setFusing(false);
      onSolvedRef.current?.(moves);
    }, FUSION_MS);
    return () => window.clearTimeout(timer);
  }, [session.won, session.moves, suppressSolved]);

  const pickCell = (cell: Cell) => {
    // A swipe also ends on a cell; do not move twice for one gesture.
    if (Date.now() - swipedAt.current < 350) return;
    boardRef.current?.focus();
    const head = headOf(body);
    const direction = (['up', 'left', 'down', 'right'] as const).find(
      (candidate) => sameCell(step(head, candidate), cell)
    );
    if (!direction) {
      setFeedback({
        tone: 'warn',
        text: 'Pick a cell next to the head, or swipe.',
      });
      return;
    }
    play(direction);
  };

  const onTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const onTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
    const start = touchRef.current;
    touchRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    swipedAt.current = Date.now();
    if (Math.abs(dx) > Math.abs(dy)) {
      play(dx > 0 ? 'right' : 'left');
    } else {
      play(dy > 0 ? 'down' : 'up');
    }
  };

  const undo = () => {
    if (session.bodies.length <= 1) return;
    const bodies = session.bodies.slice(0, -1);
    const moves = session.moves.slice(0, -1);
    setHintDirection(null);
    setFusing(false);
    setFusionFrom(null);
    setBlockedPulse(0);
    setBlockedCell(null);
    setBlockedMarkers([]);
    commit({ bodies, moves, won: false });
    setFeedback({ tone: 'info', text: 'One move undone.' });
  };

  const requestHint = () => {
    const result = solveFrom(puzzle, body);
    const direction = result.moves[0];
    if (!result.solved || !direction) {
      setFeedback({
        tone: 'warn',
        text: 'No route to the goal from here. Undo a move to try another path.',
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
      text: `Hint: ${DIRECTION_LABELS[direction].toLowerCase()}. From here the route takes ${result.moves.length} moves.`,
    });
  };

  return (
    <>
      <section className="frame">
        <div
          className="board-wrap"
          ref={boardRef}
          tabIndex={0}
          role="application"
          aria-label="Puzzle board. Arrow keys or W A S D move the head. Swipe or tap a cell next to the head on touch screens."
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <PuzzleBoard
            puzzle={puzzle}
            body={body}
            hintDirection={hintDirection}
            mood={mood}
            facing={facingOf(body)}
            onPick={pickCell}
            blockedCell={blockedCell}
            blockedMarkers={blockedMarkers}
            blockedPulse={blockedPulse}
            fusing={fusing}
            formed={solved}
            fusionFrom={fusionFrom}
          />
          {overlay}
        </div>

        <p className="feedback" data-tone={feedback.tone} aria-live="polite">
          {feedback.text}
        </p>
      </section>

      <div className="actions">
        <button
          className="action-button"
          onClick={undo}
          disabled={session.bodies.length <= 1 || solved}
          aria-label="Undo the last move"
          title="Undo (free)"
        >
          <UndoIcon />
          <span>Undo</span>
        </button>
        {allowHint ? (
          <button
            className="action-button"
            onClick={requestHint}
            disabled={solved}
            aria-label="Show a hint"
            title="Hint"
          >
            <HintIcon />
            <span>Hint</span>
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
          <UpIcon />
        </button>
        <button
          className="dpad-left"
          onClick={() => play('left')}
          aria-label="Move left"
          disabled={solved}
        >
          <LeftIcon />
        </button>
        <button
          className="dpad-down"
          onClick={() => play('down')}
          aria-label="Move down"
          disabled={solved}
        >
          <DownIcon />
        </button>
        <button
          className="dpad-right"
          onClick={() => play('right')}
          aria-label="Move right"
          disabled={solved}
        >
          <RightIcon />
        </button>
      </div>
    </>
  );
};
