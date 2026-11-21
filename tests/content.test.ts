import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  RULES_VERSION,
  cellKey,
  replayRoute,
  sameCell,
  step,
  validatePuzzle,
  type Cell,
  type ContentPuzzle,
} from '../src/shared/puzzle.ts';
import { solve } from '../src/shared/solver.ts';
import {
  CONTENT_HASH,
  dailyBoards,
  practiceBoards,
} from '../src/server/content/puzzles.ts';
import { contentRevision } from '../src/shared/puzzle.ts';
import { START_DATE, addDays, dayIndex } from '../src/shared/daily.ts';

const edgeKey = (a: Cell, b: Cell): string => {
  const first = cellKey(a);
  const second = cellKey(b);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
};

/** True when the egg can be reached without crossing any membrane edge. */
const connectedWithoutGates = (puzzle: ContentPuzzle): boolean => {
  if (puzzle.goal.kind !== 'fusion') return false;
  const blocked = new Set(
    puzzle.membranes.map((membrane) => edgeKey(membrane.a, membrane.b))
  );
  const start = puzzle.body[0];
  const seen = new Set([cellKey(start)]);
  const queue: Cell[] = [start];
  while (queue.length > 0) {
    const cell = queue.shift();
    if (!cell) break;
    if (sameCell(cell, puzzle.goal.egg)) return true;
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const next = step(cell, direction);
      if (next.x < 0 || next.y < 0 || next.x >= puzzle.width || next.y >= puzzle.height) {
        continue;
      }
      if (puzzle.walls.some((wall) => sameCell(wall, next))) continue;
      if (blocked.has(edgeKey(cell, next))) continue;
      const key = cellKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return false;
};

const allBoards: readonly ContentPuzzle[] = [...dailyBoards, ...practiceBoards];

describe('published manifest', () => {
  it('ships 30 daily chambers and 4 practice chambers', () => {
    assert.equal(dailyBoards.length, 30);
    assert.equal(practiceBoards.length, 4);
    assert.equal(CONTENT_HASH.length, 16);
  });

  it('serves the deep three-gate chamber for the current featured day', () => {
    const board = dailyBoards[1];
    assert.ok(board);
    assert.equal(board.width, 8);
    assert.equal(board.height, 7);
    assert.equal(board.receptors.length, 3);
    assert.equal(new Set(board.receptors.map((receptor) => receptor.marker)).size, 3);
    assert.ok(solve(board).moves.length >= 27);
    assert.equal(connectedWithoutGates(board), false);
    // The board was edited after it first shipped: saved routes and results
    // from the earlier version must live under a different storage revision.
    assert.equal(contentRevision(board), 2);
  });

  it('keeps every remaining hard slot deep instead of dropping to 16 moves', () => {
    for (const board of dailyBoards.slice(2)) {
      if (board.difficulty !== 'hard') continue;
      assert.equal(board.receptors.length, 3, `${board.id} needs three gates`);
      assert.ok(solve(board).moves.length >= 24, `${board.id} is too short`);
      assert.equal(connectedWithoutGates(board), false);
    }
    // Tomorrow is the first day after the edited one and must not fall back to
    // a short chamber.
    const tomorrow = dailyBoards[2];
    assert.ok(tomorrow);
    assert.equal(tomorrow.difficulty, 'hard');
    assert.equal(tomorrow.receptors.length, 3);
    assert.ok(solve(tomorrow).moves.length >= 24);
  });

  it('keeps practice as short single-gate warm-ups', () => {
    for (const board of practiceBoards) {
      assert.equal(board.membranes.length, 1);
      assert.equal(board.receptors.length, 1);
      assert.ok(solve(board).moves.length <= 13);
      assert.equal(connectedWithoutGates(board), false);
    }
  });

  it('assigns dates without gaps or duplicates', () => {
    const dates = dailyBoards.map((_, index) => addDays(START_DATE, index));
    assert.equal(new Set(dates).size, dates.length);
    dailyBoards.forEach((board, index) => {
      assert.equal(dayIndex(dates[index] ?? ''), index);
      assert.ok(board.id.length > 0);
    });
    const ids = allBoards.map((board) => board.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  for (const board of allBoards) {
    it(`${board.id} is well formed, solvable and cannot bypass its gates`, () => {
      assert.deepEqual(validatePuzzle(board), []);
      assert.equal(board.rulesVersion, RULES_VERSION);
      assert.ok(board.difficulty === 'easy' || board.difficulty === 'medium' || board.difficulty === 'hard');

      const result = solve(board);
      assert.equal(result.solved, true);
      assert.equal(replayRoute(board, result.moves).kind, 'won');
      assert.ok(result.moves.length >= 8);
      assert.equal(connectedWithoutGates(board), false);

      const shortest = result.moves.length;
      if (board.difficulty === 'easy') assert.ok(shortest <= 10);
      if (board.difficulty === 'medium') {
        assert.ok(shortest >= 11 && shortest <= 15);
      }
      if (board.difficulty === 'hard') assert.ok(shortest >= 16);
    });
  }
});
