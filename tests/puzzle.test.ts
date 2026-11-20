import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  move,
  openMarkers,
  parseDirections,
  replayRoute,
  tipOf,
  validatePuzzle,
  type Body,
  type Puzzle,
} from '../src/shared/puzzle.ts';

const cell = (x: number, y: number) => ({ x, y });

/** The worked example from the plan: 5x5, receptor A at (1,1). */
const dockingPuzzle: Puzzle = {
  id: 'test-docking',
  title: 'Worked example',
  objective: 'Dock',
  lesson: 'test',
  width: 5,
  height: 5,
  walls: [],
  body: [cell(1, 1), cell(1, 2), cell(1, 3), cell(1, 4)],
  receptors: [{ marker: 'A', cell: cell(1, 1) }],
  membranes: [{ marker: 'A', a: cell(3, 2), b: cell(2, 2) }],
  goal: { kind: 'fusion', egg: cell(2, 2), dock: cell(2, 1) },
};

const movementPuzzle: Puzzle = {
  id: 'test-movement',
  title: 'Movement',
  objective: 'Reach',
  lesson: 'test',
  width: 4,
  height: 4,
  walls: [{ x: 0, y: 0 }],
  body: [cell(1, 1), cell(1, 2), cell(1, 3), cell(2, 3)],
  receptors: [],
  membranes: [],
  goal: { kind: 'reach', cell: cell(3, 1) },
};

describe('movement and body collision', () => {
  it('moves the head and drags the body one cell', () => {
    const outcome = move(movementPuzzle, movementPuzzle.body, 'right');
    assert.equal(outcome.kind, 'moved');
    if (outcome.kind !== 'moved') return;
    assert.deepEqual(outcome.body, [
      cell(2, 1),
      cell(1, 1),
      cell(1, 2),
      cell(1, 3),
    ]);
  });

  it('blocks the segment directly behind the head', () => {
    const outcome = move(movementPuzzle, movementPuzzle.body, 'right');
    assert.equal(outcome.kind, 'moved');
    const straight: Body = [cell(1, 1), cell(2, 1), cell(3, 1), cell(3, 2)];
    assert.deepEqual(move(movementPuzzle, straight, 'right'), {
      kind: 'blocked',
      reason: { kind: 'body' },
    });
  });

  it('allows entering the cell the tip is vacating', () => {
    const coiled: Body = [cell(1, 1), cell(1, 2), cell(2, 2), cell(2, 1)];
    const outcome = move(movementPuzzle, coiled, 'right');
    assert.equal(outcome.kind, 'moved');
    if (outcome.kind !== 'moved') return;
    assert.deepEqual(outcome.body[0], cell(2, 1));
    assert.deepEqual(tipOf(outcome.body), cell(2, 2));
  });

  it('blocks walls and the board edge without moving the body', () => {
    const atEdge: Body = [cell(0, 1), cell(1, 1), cell(2, 1), cell(2, 2)];
    assert.deepEqual(move(movementPuzzle, atEdge, 'left'), {
      kind: 'blocked',
      reason: { kind: 'out-of-bounds' },
    });
    assert.deepEqual(move(movementPuzzle, atEdge, 'up'), {
      kind: 'blocked',
      reason: { kind: 'wall' },
    });
  });
});

describe('membranes and tail timing', () => {
  it('does not open a membrane for a head standing on the receptor', () => {
    const headOnReceptor: Puzzle = {
      ...movementPuzzle,
      receptors: [{ marker: 'A', cell: cell(1, 1) }],
      membranes: [{ marker: 'A', a: cell(1, 1), b: cell(2, 1) }],
    };
    assert.deepEqual(openMarkers(headOnReceptor, headOnReceptor.body[0]), ['A']);
    assert.deepEqual(openMarkers(headOnReceptor, tipOf(headOnReceptor.body)), []);
    assert.deepEqual(move(headOnReceptor, headOnReceptor.body, 'right'), {
      kind: 'blocked',
      reason: { kind: 'membrane', markers: ['A'] },
    });
  });

  it('opens only when the tip arrives, then allows the crossing', () => {
    const first = move(dockingPuzzle, dockingPuzzle.body, 'right');
    assert.equal(first.kind, 'moved');
    if (first.kind !== 'moved') return;
    const second = move(dockingPuzzle, first.body, 'right');
    assert.equal(second.kind, 'moved');
    if (second.kind !== 'moved') return;

    // The tip is still two cells from the receptor, so the gate stays shut.
    assert.deepEqual(openMarkers(dockingPuzzle, tipOf(second.body)), []);
    const third = move(dockingPuzzle, second.body, 'down');
    assert.equal(third.kind, 'moved');
    if (third.kind !== 'moved') return;
    assert.deepEqual(tipOf(third.body), cell(1, 1));
    assert.deepEqual(openMarkers(dockingPuzzle, tipOf(third.body)), ['A']);

    // The tip leaves the receptor with this move, but the gate is read first.
    const win = move(dockingPuzzle, third.body, 'left');
    assert.equal(win.kind, 'won');
    if (win.kind !== 'won') return;
    assert.deepEqual(tipOf(win.body), cell(2, 1));
  });

  it('rejects the egg without a simultaneous dock', () => {
    const undocked: Puzzle = {
      ...dockingPuzzle,
      goal: { kind: 'fusion', egg: cell(2, 2), dock: cell(4, 4) },
    };
    const first = move(undocked, undocked.body, 'right');
    const second = first.kind === 'moved' ? move(undocked, first.body, 'right') : null;
    const third = second?.kind === 'moved' ? move(undocked, second.body, 'down') : null;
    assert.ok(third?.kind === 'moved');
    if (!third || third.kind !== 'moved') return;
    assert.deepEqual(move(undocked, third.body, 'left'), {
      kind: 'blocked',
      reason: { kind: 'egg-not-docked' },
    });
  });

  it('keeps the body threaded after the head crossed a closing membrane', () => {
    const reachPuzzle: Puzzle = {
      ...dockingPuzzle,
      goal: { kind: 'reach', cell: cell(2, 2) },
    };
    const result = replayRoute(reachPuzzle, ['right', 'right', 'down', 'left']);
    assert.equal(result.kind, 'won');
    if (result.kind !== 'won') return;
    assert.equal(result.body.length, 4);
    // The tip has left the receptor, so the gate is closed again, but the body
    // is not cut or altered by the closing membrane.
    assert.deepEqual(openMarkers(reachPuzzle, tipOf(result.body)), []);
    const stepBack = move(reachPuzzle, result.body, 'left');
    assert.equal(stepBack.kind, 'moved');
    if (stepBack.kind !== 'moved') return;
    assert.equal(stepBack.body.length, 4);
  });
});

describe('input parsing', () => {
  it('accepts only the four direction words', () => {
    assert.deepEqual(parseDirections(['up', 'left']), ['up', 'left']);
    assert.deepEqual(parseDirections([]), []);
    assert.equal(parseDirections(['up', 'diagonal']), null);
    assert.equal(parseDirections(['Up']), null);
    assert.equal(parseDirections('up'), null);
    assert.equal(parseDirections([1, 2]), null);
  });
});

describe('replay and validation', () => {
  it('replays the worked example in four moves', () => {
    const result = replayRoute(dockingPuzzle, ['right', 'right', 'down', 'left']);
    assert.equal(result.kind, 'won');
    assert.equal(result.length, 4);
  });

  it('reports the first illegal move of a route', () => {
    const result = replayRoute(dockingPuzzle, ['down']);
    assert.deepEqual(result, {
      kind: 'blocked',
      body: dockingPuzzle.body,
      length: 0,
      reason: { kind: 'body' },
    });
  });

  it('accepts the worked example', () => {
    assert.deepEqual(validatePuzzle(dockingPuzzle), []);
  });

  it('catches overlapping and out-of-bounds segments', () => {
    const broken: Puzzle = {
      ...dockingPuzzle,
      body: [cell(1, 1), cell(1, 1), cell(1, 3), cell(9, 9)],
    };
    const problems = validatePuzzle(broken);
    assert.ok(problems.some((problem) => problem.includes('duplicate')));
    assert.ok(problems.some((problem) => problem.includes('outside')));
  });
});
