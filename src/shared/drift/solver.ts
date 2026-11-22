import { step } from './engine.ts';
import { DIRECTIONS, type Direction, type DriftLevel, type DriftState } from './types.ts';

export type SolveResult = {
  moves: Direction[];
  explored: number;
};

const stateKey = (state: DriftState): string => {
  const body = state.body.map((part) => `${part.x},${part.y}`).join(';');
  const fruits = state.fruits
    .map((fruit) => `${fruit.x},${fruit.y}`)
    .sort()
    .join(';');
  return `${body}|${fruits}`;
};

/**
 * Breadth-first search over the full chain state. Used offline to prove demo
 * chambers are solvable; the client never needs to run this.
 */
export const solveLevel = (
  level: DriftLevel,
  maxStates = 250_000
): SolveResult | null => {
  const start: DriftState = {
    body: level.start,
    fruits: level.fruits,
    dead: null,
    won: false,
    moves: 0,
  };
  const queue: { state: DriftState; path: Direction[] }[] = [
    { state: start, path: [] },
  ];
  const seen = new Set<string>([stateKey(start)]);
  let cursor = 0;

  while (cursor < queue.length && seen.size < maxStates) {
    const current = queue[cursor];
    cursor += 1;
    if (!current) continue;
    for (const direction of DIRECTIONS) {
      const result = step(level, current.state, direction);
      if (!result.moved || result.state.dead) continue;
      const path = [...current.path, direction];
      if (result.state.won) {
        return { moves: path, explored: seen.size };
      }
      const key = stateKey(result.state);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: result.state, path });
    }
  }
  return null;
};
