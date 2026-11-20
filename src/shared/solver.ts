/**
 * Bounded breadth-first search over ordered-body states.
 *
 * Gate state is derived from the tail tip, so the search key is the body alone.
 * On grids up to 6x6 the state space stays small enough for exhaustive checks.
 */
import {
  DIRECTIONS,
  cellKey,
  move,
  type Body,
  type Direction,
  type Puzzle,
} from './puzzle.ts';

export type SolveResult = {
  solved: boolean;
  moves: Direction[];
  statesExplored: number;
};

export const bodyKey = (body: Body): string => body.map(cellKey).join('>');

export const solveFrom = (puzzle: Puzzle, start: Body): SolveResult => {
  const startKey = bodyKey(start);
  const parents = new Map<
    string,
    { previous: string; direction: Direction } | null
  >([[startKey, null]]);
  const queue: Body[] = [start];
  let cursor = 0;
  let statesExplored = 0;

  while (cursor < queue.length) {
    const body = queue[cursor];
    cursor += 1;
    if (!body) break;
    statesExplored += 1;

    for (const direction of DIRECTIONS) {
      const outcome = move(puzzle, body, direction);
      if (outcome.kind === 'blocked') continue;
      const key = bodyKey(outcome.body);
      if (parents.has(key)) continue;
      parents.set(key, { previous: bodyKey(body), direction });
      if (outcome.kind === 'won') {
        return {
          solved: true,
          moves: reconstruct(parents, key),
          statesExplored,
        };
      }
      queue.push(outcome.body);
    }
  }

  return { solved: false, moves: [], statesExplored };
};

const reconstruct = (
  parents: Map<string, { previous: string; direction: Direction } | null>,
  endKey: string
): Direction[] => {
  const moves: Direction[] = [];
  let key: string | undefined = endKey;
  while (key) {
    const entry = parents.get(key);
    if (!entry) break;
    moves.push(entry.direction);
    key = entry.previous;
  }
  return moves.reverse();
};

export const solve = (puzzle: Puzzle): SolveResult =>
  solveFrom(puzzle, puzzle.body);

/**
 * First move of a shortest route from the current body.
 * Returns undefined when the current state can no longer win.
 */
export const nextMove = (
  puzzle: Puzzle,
  body: Body
): Direction | undefined => {
  const result = solveFrom(puzzle, body);
  return result.moves[0];
};
