import assert from 'node:assert/strict';
import test from 'node:test';
import { initialState, levelFromAscii, step } from '../src/shared/drift/engine.ts';
import { driftLevels } from '../src/shared/drift/levels.ts';
import { solveLevel } from '../src/shared/drift/solver.ts';
import type { Direction } from '../src/shared/drift/types.ts';

const run = (level = driftLevels[0], moves: Direction[] = []) => {
  let state = initialState(level);
  for (const direction of moves) {
    state = step(level, state, direction).state;
  }
  return state;
};

test('every chamber is solvable and the solver proves it', () => {
  assert.equal(driftLevels.length, 3);
  for (const level of driftLevels) {
    const solution = solveLevel(level);
    assert.ok(solution, `${level.id} needs a route`);
    assert.ok(solution.moves.length >= 8, `${level.id} is too short`);
    assert.equal(run(level, solution.moves).won, true, `${level.id} route must win`);
  }
});

test('moving into the body is blocked', () => {
  const level = driftLevels[0];
  const result = step(level, initialState(level), 'left');
  assert.equal(result.moved, false);
});

test('protein growth keeps the tail instead of dropping it', () => {
  const level = driftLevels[0];
  const start = initialState(level);
  const grew = step(level, start, 'up');
  assert.equal(grew.ate, true);
  assert.equal(grew.state.body.length, start.body.length + 1);
  assert.equal(grew.state.fruits.length, start.fruits.length - 1);
});

test('the egg stays shut until every protein is gone', () => {
  const level = levelFromAscii(
    {
      id: 'shut',
      title: 'Shut',
      subtitle: '',
      hint: '',
    },
    [
      '.....',
      '..X..',
      '.@H..',
      '..o..',
      '#####',
    ]
  );
  const result = step(level, initialState(level), 'up');
  assert.equal(result.state.won, false);
  assert.equal(result.state.dead, null);
});

test('the chain falls as one piece when nothing supports it', () => {
  const level = levelFromAscii(
    {
      id: 'fall',
      title: 'Fall',
      subtitle: '',
      hint: '',
    },
    [
      '......',
      '..oH..',
      '......',
      '...X..',
      '######',
    ]
  );
  const result = step(level, initialState(level), 'right');
  assert.equal(result.moved, true);
  assert.equal(result.frames.length > 1, true);
  assert.equal(result.state.body[0]?.y, 3);
});

test('falling into a spike ends the attempt', () => {
  const level = levelFromAscii(
    {
      id: 'spike',
      title: 'Spike',
      subtitle: '',
      hint: '',
    },
    [
      '......',
      '..oH..',
      '......',
      '#####X',
    ]
  );
  const levelWithSpike = { ...level, spikes: [{ x: 4, y: 2 }] };
  const result = step(levelWithSpike, initialState(levelWithSpike), 'right');
  assert.equal(result.state.dead, 'spike');
});
