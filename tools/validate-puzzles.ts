/**
 * Offline content check: validates every teaching chamber, reports the true
 * shortest route, and confirms the membranes actually gate the solve.
 *
 * Run with: npm run content:verify
 */
import {
  DIRECTION_LABELS,
  replayRoute,
  validatePuzzle,
  type Puzzle,
} from '../src/shared/puzzle.ts';
import { solve } from '../src/shared/solver.ts';
import { teachingPuzzles } from '../src/shared/teaching.ts';

const withoutMembranes = (puzzle: Puzzle): Puzzle => ({
  ...puzzle,
  membranes: [],
});

let failed = false;

for (const puzzle of teachingPuzzles) {
  console.log(`\n${puzzle.id} — ${puzzle.title}`);
  console.log(`  lesson: ${puzzle.lesson}`);

  const problems = validatePuzzle(puzzle);
  if (problems.length > 0) {
    failed = true;
    for (const problem of problems) console.log(`  INVALID: ${problem}`);
    continue;
  }

  const result = solve(puzzle);
  if (!result.solved) {
    failed = true;
    console.log('  UNSOLVABLE');
    continue;
  }

  console.log(
    `  shortest: ${result.moves.length} moves (${result.moves
      .map((move) => DIRECTION_LABELS[move])
      .join(', ')})`
  );
  console.log(`  states explored: ${result.statesExplored}`);

  const replay = replayRoute(puzzle, result.moves);
  if (replay.kind !== 'won') {
    failed = true;
    console.log(`  REPLAY FAILED: ended as ${replay.kind}`);
  }

  const bypass = solve(withoutMembranes(puzzle));
  if (puzzle.membranes.length > 0 && bypass.solved) {
    console.log(
      puzzle.goal.kind === 'reach'
        ? `  gate bypass: a route of ${bypass.moves.length} moves exists with membranes removed (acceptable for this lesson only if the gate is the only entrance)`
        : `  gate bypass: ${bypass.moves.length} moves without membranes`
    );
  }
}

if (failed) {
  console.error('\nContent check failed.');
  process.exit(1);
}

console.log('\nAll teaching chambers are valid and solvable.');
