import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  replayRoute,
  validatePuzzle,
  type Puzzle,
} from '../src/shared/puzzle.ts';
import { nextMove, solve, solveFrom } from '../src/shared/solver.ts';
import { teachingPuzzles } from '../src/shared/teaching.ts';

const dockPuzzle = teachingPuzzles[2];

describe('teaching chambers', () => {
  for (const puzzle of teachingPuzzles) {
    it(`${puzzle.id} validates`, () => {
      assert.deepEqual(validatePuzzle(puzzle), []);
    });

    it(`${puzzle.id} is solvable and its route wins`, () => {
      const result = solve(puzzle);
      assert.equal(result.solved, true);
      const replay = replayRoute(puzzle, result.moves);
      assert.equal(replay.kind, 'won');
    });
  }

  it('solves the worked docking example in the planned four moves', () => {
    assert.deepEqual(solve(dockPuzzle).moves, [
      'right',
      'right',
      'down',
      'left',
    ]);
  });

  it('finds no three-move docking route', () => {
    // The BFS minimum is four; the hand-checked three-move prefix leaves the
    // head on the wrong side of membrane A.
    const threeMoves = replayRoute(dockPuzzle, ['right', 'right', 'down']);
    assert.equal(threeMoves.kind, 'incomplete');
    assert.equal(solveFrom(dockPuzzle, dockPuzzle.body).moves.length, 4);
  });

  it('reports an unreachable goal as unsolvable', () => {
    const sealed: Puzzle = {
      id: 'test-sealed',
      title: 'Sealed',
      objective: 'none',
      lesson: 'test',
      width: 3,
      height: 3,
      walls: [
        { x: 2, y: 1 },
        { x: 1, y: 2 },
      ],
      body: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
      receptors: [],
      membranes: [],
      goal: { kind: 'reach', cell: { x: 2, y: 2 } },
    };
    const result = solve(sealed);
    assert.equal(result.solved, false);
    assert.deepEqual(result.moves, []);
  });
});

describe('hints', () => {
  it('suggests the first move of the shortest route', () => {
    assert.equal(nextMove(dockPuzzle, dockPuzzle.body), 'right');
  });

  it('keeps guiding after a legal detour', () => {
    const detour = dockPuzzle.body;
    const afterLeft = replayRoute(
      { ...dockPuzzle, body: detour },
      ['left']
    );
    assert.equal(afterLeft.kind, 'incomplete');
    const direction = nextMove(dockPuzzle, afterLeft.body);
    assert.ok(direction);
    const rest = solveFrom(dockPuzzle, afterLeft.body);
    assert.equal(rest.solved, true);
    const finish = replayRoute(
      { ...dockPuzzle, body: afterLeft.body },
      rest.moves
    );
    assert.equal(finish.kind, 'won');
    assert.ok(rest.moves.length > 3);
  });

  it('has no suggestion when the goal is walled off', () => {
    const stuck: Puzzle = {
      id: 'test-stuck',
      title: 'Stuck',
      objective: 'none',
      lesson: 'test',
      width: 4,
      height: 4,
      walls: [
        { x: 0, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 0 },
      ],
      body: [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 2, y: 2 },
        { x: 1, y: 2 },
      ],
      receptors: [],
      membranes: [],
      goal: { kind: 'reach', cell: { x: 0, y: 0 } },
    };
    assert.equal(nextMove(stuck, stuck.body), undefined);
  });
});
