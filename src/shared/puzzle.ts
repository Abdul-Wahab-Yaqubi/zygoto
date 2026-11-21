/**
 * Tailprint rules engine (rules version 0).
 *
 * State is deterministic: the ordered body [head, middle, middle, tip] is the
 * whole truth. Membrane state is derived from the tail tip, never stored.
 */

export type Direction = 'up' | 'down' | 'left' | 'right';

export type Cell = { x: number; y: number };

export type Body = readonly [Cell, Cell, Cell, Cell];

export type Marker = 'A' | 'B' | 'C';

export type Receptor = { marker: Marker; cell: Cell };

export type Membrane = { marker: Marker; a: Cell; b: Cell };

export type Goal =
  | { kind: 'fusion'; egg: Cell; dock: Cell }
  | { kind: 'reach'; cell: Cell };

export type Puzzle = {
  id: string;
  title: string;
  objective: string;
  lesson: string;
  width: number;
  height: number;
  walls: readonly Cell[];
  body: Body;
  receptors: readonly Receptor[];
  membranes: readonly Membrane[];
  goal: Goal;
};

export type Difficulty = 'easy' | 'medium' | 'hard';

/** A published chamber: puzzle data plus its editorial metadata. */
export type ContentPuzzle = Puzzle & {
  difficulty: Difficulty;
  tags: readonly string[];
  rulesVersion: number;
  /**
   * Bumped whenever the board geometry of an already-published day changes.
   * Saved routes and completions are keyed by it, so an edited board can never
   * show a route or a finished result from the previous version.
   */
  boardRevision?: number;
};

/** Storage revision of a board. Unset means the original, revision 1. */
export const contentRevision = (puzzle: ContentPuzzle): number =>
  puzzle.boardRevision ?? 1;

export type BlockReason =
  | { kind: 'out-of-bounds' }
  | { kind: 'wall' }
  | { kind: 'body' }
  | { kind: 'membrane'; markers: readonly Marker[] }
  | { kind: 'egg-not-docked' };

export type MoveOutcome =
  | { kind: 'moved'; body: Body }
  | { kind: 'won'; body: Body }
  | { kind: 'blocked'; reason: BlockReason };

export type RouteResult =
  | { kind: 'won'; body: Body; length: number }
  | { kind: 'incomplete'; body: Body; length: number }
  | { kind: 'blocked'; body: Body; length: number; reason: BlockReason };

export const parseDirections = (value: unknown): Direction[] | null => {
  if (!Array.isArray(value)) return null;
  const directions: Direction[] = [];
  for (const entry of value) {
    if (entry !== 'up' && entry !== 'down' && entry !== 'left' && entry !== 'right') {
      return null;
    }
    directions.push(entry);
  }
  return directions;
};

export const RULES_VERSION = 1;
/** Bumped for every shipped content/UI build; surfaced on the daily post. */
export const CONTENT_VERSION = 2;

export const DIRECTIONS: readonly Direction[] = ['up', 'left', 'down', 'right'];

const DELTAS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const DIRECTION_LABELS: Record<Direction, string> = {
  up: 'Up',
  down: 'Down',
  left: 'Left',
  right: 'Right',
};

export const sameCell = (a: Cell, b: Cell): boolean =>
  a.x === b.x && a.y === b.y;

export const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`;

export const cellLabel = (cell: Cell): string => `${cell.x},${cell.y}`;

export const step = (cell: Cell, direction: Direction): Cell => {
  const delta = DELTAS[direction];
  return { x: cell.x + delta.x, y: cell.y + delta.y };
};

export const headOf = (body: Body): Cell => body[0];

export const tipOf = (body: Body): Cell => body[3];

export const isInside = (puzzle: Puzzle, cell: Cell): boolean =>
  cell.x >= 0 &&
  cell.y >= 0 &&
  cell.x < puzzle.width &&
  cell.y < puzzle.height;

export const isWall = (puzzle: Puzzle, cell: Cell): boolean =>
  puzzle.walls.some((wall) => sameCell(wall, cell));

export const isBodyCell = (body: Body, cell: Cell): boolean =>
  body.some((segment) => sameCell(segment, cell));

/** Markers whose receptor currently carries the tail tip. */
export const openMarkers = (puzzle: Puzzle, tip: Cell): Marker[] =>
  puzzle.receptors
    .filter((receptor) => sameCell(receptor.cell, tip))
    .map((receptor) => receptor.marker);

export const membranesOnEdge = (
  puzzle: Puzzle,
  from: Cell,
  to: Cell
): Membrane[] =>
  puzzle.membranes.filter(
    (membrane) =>
      (sameCell(membrane.a, from) && sameCell(membrane.b, to)) ||
      (sameCell(membrane.a, to) && sameCell(membrane.b, from))
  );

export const closedMarkersOnEdge = (
  puzzle: Puzzle,
  body: Body,
  from: Cell,
  to: Cell
): Marker[] => {
  const open = openMarkers(puzzle, tipOf(body));
  return membranesOnEdge(puzzle, from, to)
    .map((membrane) => membrane.marker)
    .filter((marker) => !open.includes(marker));
};

export const isEdgeOpen = (
  puzzle: Puzzle,
  body: Body,
  from: Cell,
  to: Cell
): boolean => closedMarkersOnEdge(puzzle, body, from, to).length === 0;

const validateBodyForMove = (
  puzzle: Puzzle,
  body: Body,
  target: Cell
): BlockReason | null => {
  if (!isInside(puzzle, target)) return { kind: 'out-of-bounds' };
  if (isWall(puzzle, target)) return { kind: 'wall' };
  if (sameCell(target, body[1]) || sameCell(target, body[2])) {
    return { kind: 'body' };
  }
  const closed = closedMarkersOnEdge(puzzle, body, headOf(body), target);
  if (closed.length > 0) return { kind: 'membrane', markers: closed };
  return null;
};

/**
 * One move of the head. Membrane state is read from the tail tip *before* the
 * head crosses, so a tip that arrives with this move opens the gate for a later
 * move, and a tip that leaves does not cancel this crossing.
 */
export const move = (
  puzzle: Puzzle,
  body: Body,
  direction: Direction
): MoveOutcome => {
  const head = body[0];
  const target = step(head, direction);
  const blocked = validateBodyForMove(puzzle, body, target);
  if (blocked) return { kind: 'blocked', reason: blocked };

  const next: Body = [target, head, body[1], body[2]];

  if (puzzle.goal.kind === 'reach') {
    if (sameCell(target, puzzle.goal.cell)) return { kind: 'won', body: next };
    return { kind: 'moved', body: next };
  }

  if (sameCell(target, puzzle.goal.egg)) {
    if (sameCell(tipOf(next), puzzle.goal.dock)) {
      return { kind: 'won', body: next };
    }
    return { kind: 'blocked', reason: { kind: 'egg-not-docked' } };
  }

  return { kind: 'moved', body: next };
};

export const legalDirections = (
  puzzle: Puzzle,
  body: Body
): Direction[] =>
  DIRECTIONS.filter((direction) => move(puzzle, body, direction).kind !== 'blocked');

/** Replay a move list from the puzzle start with the same transition function. */
export const replayRoute = (
  puzzle: Puzzle,
  directions: readonly Direction[]
): RouteResult => {
  let body = puzzle.body;
  for (const [index, direction] of directions.entries()) {
    const outcome = move(puzzle, body, direction);
    if (outcome.kind === 'blocked') {
      return {
        kind: 'blocked',
        body,
        length: index,
        reason: outcome.reason,
      };
    }
    body = outcome.body;
    if (outcome.kind === 'won') {
      return { kind: 'won', body, length: index + 1 };
    }
  }
  return { kind: 'incomplete', body, length: directions.length };
};

const adjacent = (a: Cell, b: Cell): boolean =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

const goalCells = (goal: Goal): Cell[] =>
  goal.kind === 'fusion' ? [goal.egg, goal.dock] : [goal.cell];

/** Editorial/technical validation. Empty array means the board is well formed. */
export const validatePuzzle = (puzzle: Puzzle): string[] => {
  const problems: string[] = [];

  if (puzzle.width < 3 || puzzle.height < 3) {
    problems.push('board must be at least 3x3');
  }

  const bodyKeys = new Set(puzzle.body.map(cellKey));
  if (bodyKeys.size !== 4) problems.push('body has duplicate cells');

  puzzle.body.forEach((segment, index) => {
    if (!isInside(puzzle, segment)) {
      problems.push(`body segment ${index} is outside the board`);
    }
    if (isWall(puzzle, segment)) {
      problems.push(`body segment ${index} sits on a wall`);
    }
    if (index > 0) {
      const previous = puzzle.body[index - 1];
      if (previous && !adjacent(previous, segment)) {
        problems.push(`body segment ${index} is not adjacent to the previous one`);
      }
    }
  });

  for (const receptor of puzzle.receptors) {
    if (!isInside(puzzle, receptor.cell)) {
      problems.push(`receptor ${receptor.marker} is outside the board`);
    }
    if (isWall(puzzle, receptor.cell)) {
      problems.push(`receptor ${receptor.marker} sits on a wall`);
    }
    if (
      !puzzle.membranes.some((membrane) => membrane.marker === receptor.marker)
    ) {
      problems.push(`receptor ${receptor.marker} has no membrane`);
    }
  }

  for (const membrane of puzzle.membranes) {
    if (!isInside(puzzle, membrane.a) || !isInside(puzzle, membrane.b)) {
      problems.push(`membrane ${membrane.marker} has an endpoint outside the board`);
    }
    if (!adjacent(membrane.a, membrane.b)) {
      problems.push(`membrane ${membrane.marker} is not on an adjacent edge`);
    }
    if (isWall(puzzle, membrane.a) || isWall(puzzle, membrane.b)) {
      problems.push(`membrane ${membrane.marker} touches a wall`);
    }
    if (
      !puzzle.receptors.some((receptor) => receptor.marker === membrane.marker)
    ) {
      problems.push(`membrane ${membrane.marker} has no receptor`);
    }
  }

  for (const cell of goalCells(puzzle.goal)) {
    if (!isInside(puzzle, cell)) {
      problems.push('goal is outside the board');
    }
    if (isWall(puzzle, cell)) {
      problems.push('goal sits on a wall');
    }
  }

  if (puzzle.goal.kind === 'fusion') {
    if (sameCell(puzzle.goal.egg, puzzle.goal.dock)) {
      problems.push('egg and dock must be different cells');
    }
    if (
      sameCell(headOf(puzzle.body), puzzle.goal.egg) &&
      sameCell(tipOf(puzzle.body), puzzle.goal.dock)
    ) {
      problems.push('board starts already solved');
    }
  } else if (sameCell(headOf(puzzle.body), puzzle.goal.cell)) {
    problems.push('board starts already solved');
  }

  return problems;
};
