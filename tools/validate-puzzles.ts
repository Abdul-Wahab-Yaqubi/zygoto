/**
 * Offline content check: validates every teaching, daily and practice chamber,
 * reports the true shortest route and confirms the membranes are a cut (the
 * egg cannot be reached by walking around every gate).
 *
 * Run with: npm run content:verify
 */
import {
  CONTENT_HASH,
  dailyBoards,
  practiceBoards,
} from '../src/server/content/puzzles.ts';
import {
  DIRECTION_LABELS,
  cellKey,
  replayRoute,
  sameCell,
  step,
  validatePuzzle,
  type Cell,
  type ContentPuzzle,
  type Puzzle,
} from '../src/shared/puzzle.ts';
import { solve } from '../src/shared/solver.ts';
import { teachingPuzzles } from '../src/shared/teaching.ts';
import { START_DATE, addDays, formatDateLabel } from '../src/shared/daily.ts';

const edgeKey = (a: Cell, b: Cell): string => {
  const first = cellKey(a);
  const second = cellKey(b);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
};

const connectedWithoutGates = (puzzle: Puzzle): boolean => {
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
      if (
        next.x < 0 ||
        next.y < 0 ||
        next.x >= puzzle.width ||
        next.y >= puzzle.height
      ) {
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

const check = (
  puzzle: Puzzle,
  label: string,
  requireCut = true
): boolean => {
  console.log(`\n${puzzle.id} — ${puzzle.title}${label ? ` (${label})` : ''}`);
  const problems = validatePuzzle(puzzle);
  if (problems.length > 0) {
    for (const problem of problems) console.log(`  INVALID: ${problem}`);
    return false;
  }

  const result = solve(puzzle);
  if (!result.solved) {
    console.log('  UNSOLVABLE');
    return false;
  }
  console.log(
    `  shortest: ${result.moves.length} moves (${result.moves
      .map((move) => DIRECTION_LABELS[move])
      .join(', ')})`
  );
  console.log(`  states explored: ${result.statesExplored}`);

  const replay = replayRoute(puzzle, result.moves);
  if (replay.kind !== 'won') {
    console.log(`  REPLAY FAILED: ended as ${replay.kind}`);
    return false;
  }

  if (puzzle.goal.kind === 'fusion' && requireCut) {
    if (connectedWithoutGates(puzzle)) {
      console.log('  GATE BYPASS: the egg is reachable without crossing a membrane');
      return false;
    }
    console.log('  gates: every route must cross a membrane');
  }
  return true;
};

let failed = false;

console.log('Teaching chambers');
for (const puzzle of teachingPuzzles) {
  // A teaching board may offer a second entrance; it only has to teach one rule.
  if (!check(puzzle, puzzle.lesson, false)) failed = true;
}

console.log('\nDaily calendar');
dailyBoards.forEach((board, index) => {
  const date = addDays(START_DATE, index);
  const target = board as ContentPuzzle;
  if (!check(target, `${formatDateLabel(date)} · ${board.difficulty}`)) {
    failed = true;
    return;
  }
  const shortest = solve(target).moves.length;
  const inRange =
    (target.difficulty === 'easy' && shortest <= 10) ||
    (target.difficulty === 'medium' && shortest >= 11 && shortest <= 15) ||
    (target.difficulty === 'hard' && shortest >= 16);
  if (!inRange) {
    console.log(`  DIFFICULTY MISMATCH: ${target.difficulty} at ${shortest}`);
    failed = true;
  }
});

console.log('\nPractice chambers');
for (const board of practiceBoards) {
  if (!check(board, board.difficulty)) failed = true;
}

console.log(`\nContent hash: ${CONTENT_HASH}`);
console.log(
  `Calendar: ${dailyBoards.length} days, ${START_DATE} to ${addDays(
    START_DATE,
    dailyBoards.length - 1
  )}`
);

if (failed) {
  console.error('\nContent check failed.');
  process.exit(1);
}

console.log('\nAll chambers are valid, solvable and gate-forced.');
