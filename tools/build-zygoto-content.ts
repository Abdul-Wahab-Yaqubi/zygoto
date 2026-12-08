/**
 * Offline solver pass over every Zygoto level.
 *
 * Runs the identical engine the Hint button uses in the browser:
 * `GameSolver` from the bundled upstream Snakebird implementation
 * (public/snakebird/js/GameSolver.js, MIT, Fabian Michel). The scripts are
 * plain <script> files with no DOM dependencies, so they are evaluated in one
 * vm context instead of being reimplemented.
 *
 * For each level it records
 *   - the shortest route (BFS, so the first solution found is optimal),
 *   - the number of states the search had to visit,
 *   - the coordination load (snakes, proteins).
 *
 * Those feed two things in public/snakebird/js/zygoto-puzzle-data.js:
 *   ZYGOTO_SOLUTIONS  — optimal route per level, so a hint on the optimal line
 *                       is instant instead of re-running a search.
 *   ZYGOTO_DIFFICULTY — a measured 0-100 difficulty score shown in the daily
 *                       archive, replacing the par-based estimate.
 *
 * Levels are independent, so they are solved in parallel worker threads; a
 * level that exceeds the budget is reported and left to the in-game search.
 *
 * Usage:
 *   npm run content:zygoto
 *   ZYGOTO_SOLVE_MS=300000 npm run content:zygoto   # more time per level
 *   ZYGOTO_ONLY=3,4,5 npm run content:zygoto        # calibrate a few levels
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { createContext, runInContext } from 'node:vm';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const ENGINE_DIR = 'public/snakebird/js';
const OUTPUT = `${ENGINE_DIR}/zygoto-puzzle-data.js`;

const ENGINE_SCRIPTS = [
  'ds.js',
  'GameState.js',
  'gameTransition.js',
  'GameSolver.js',
  'levels/std_lvls.js',
];

const FOUND_SOLUTION = 3;

type MeasuredRoute = { snake: string; direction: string };

type Measurement = {
  index: number;
  status: number;
  moves: number;
  states: number;
  ms: number;
  snakes: number;
  fruits: number;
  route: MeasuredRoute[];
};

const loadEngine = () => {
  const source = ENGINE_SCRIPTS.map((file) =>
    readFileSync(`${ENGINE_DIR}/${file}`, 'utf8')
  ).join('\n;\n');
  const context = createContext({ console });
  runInContext(source, context, { filename: 'zygoto-engine.js' });
  return context;
};

const solveLevel = (
  context: ReturnType<typeof loadEngine>,
  index: number,
  budgetMs: number
): Measurement => {
  context.SOLVE_INDEX = index;
  context.SOLVE_BUDGET_MS = budgetMs;
  return runInContext(
    `(function () {
      const directionName = (vector) =>
        vector[0] === -1 ? 'left'
          : vector[0] === 1 ? 'right'
            : vector[1] === -1 ? 'up'
              : 'down';
      const level = std_levels[SOLVE_INDEX];
      const started = Date.now();
      const solver = new GameSolver(new GameState(level.board));
      const result = solver.solve(
        level.fallThrough === true,
        level.changeGravity === true,
        level.options || {},
        SOLVE_BUDGET_MS
      );
      const [status, states, , solMoves, solMoveIdx] = result;
      const route = [];
      if (status === ${FOUND_SOLUTION}) {
        let cursor = solMoveIdx;
        while (cursor >= 0) {
          const move = solver.movesArray[cursor];
          if (!move) break;
          route.push({ snake: move[0], direction: directionName(move[1]) });
          cursor = move[2];
        }
        route.reverse();
      }
      const board = level.board;
      return {
        index: SOLVE_INDEX,
        status,
        moves: solMoves,
        states,
        ms: Date.now() - started,
        snakes: (board.match(/[A-U]/g) || []).length,
        fruits: (board.match(/@/g) || []).length,
        route,
      };
    })()`,
    context
  ) as Measurement;
};

const levelCount = (context: ReturnType<typeof loadEngine>): number =>
  runInContext('std_levels.length', context) as number;

const levelName = (context: ReturnType<typeof loadEngine>, index: number): string =>
  runInContext(`std_levels[${index}].name`, context) as string;

const scale = (value: number, min: number, max: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
};

/**
 * Difficulty from the search itself rather than from board furniture: half of
 * the weight is how large the decision tree was (log10 of visited states), the
 * rest splits between the length of the optimal route and how many sperm must
 * be coordinated. A wide, long, multi-sperm board lands near 100; a short
 * tutorial board near 0.
 */
const scoreFor = (measurement: Measurement): number => {
  const search = scale(Math.log10(Math.max(measurement.states, 1)), 1.5, 5.8);
  const route = scale(measurement.moves, 5, 65);
  const coordination = scale(measurement.snakes, 1, 6);
  const assembly = 0.5 * search + 0.32 * route + 0.18 * coordination;
  return Math.round(Math.min(100, Math.max(1, assembly * 100)));
};

/* -------------------------------------------------------------------------- */
/* Worker mode: solve one level per message, reusing the loaded engine.        */
/* -------------------------------------------------------------------------- */

if (!isMainThread) {
  const context = loadEngine();
  parentPort?.on('message', (message: { index: number; budgetMs: number }) => {
    try {
      parentPort?.postMessage({
        ok: true,
        measurement: solveLevel(context, message.index, message.budgetMs),
      });
    } catch (error) {
      parentPort?.postMessage({
        ok: false,
        index: message.index,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });
} else {
  const budgetMs = Number(process.env.ZYGOTO_SOLVE_MS ?? 120_000);
  const only = process.env.ZYGOTO_ONLY
    ? process.env.ZYGOTO_ONLY.split(',')
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isInteger(value))
    : null;

  const context = loadEngine();
  const total = levelCount(context);

  const measurements: Measurement[] = [];
  const failures: { index: number; error: string }[] = [];

  if (only) {
    for (const index of only) {
      const measurement = solveLevel(context, index, budgetMs);
      measurements.push(measurement);
      console.log(`${index} ${levelName(context, index)} ${describe(measurement)}`);
    }
  } else {
    const workers = Math.max(1, Math.min(8, availableParallelism()));
    const queue = Array.from({ length: total }, (_, index) => index);
    const started = Date.now();
    let finished = 0;

    await new Promise<void>((resolve) => {
      let active = 0;
      const next = (worker: Worker) => {
        const index = queue.shift();
        if (index === undefined) {
          active -= 1;
          if (active === 0) resolve();
          return;
        }
        worker.postMessage({ index, budgetMs });
      };
      for (let slot = 0; slot < workers; slot += 1) {
        active += 1;
        const worker = new Worker(new URL(import.meta.url), {
          workerData: { slot },
        });
        worker.on('message', (message) => {
          if (message.ok) {
            measurements.push(message.measurement as Measurement);
            console.log(
              `${String(++finished).padStart(2)}/${total} ${String(message.measurement.index).padStart(2)} ${levelName(context, message.measurement.index)} ${describe(message.measurement)}`
            );
          } else {
            failures.push({ index: message.index, error: message.error });
            console.warn(`solver crashed on level ${message.index}: ${message.error}`);
          }
          next(worker);
        });
        worker.on('error', (error) => {
          failures.push({ index: -1, error: error.message });
          active -= 1;
          if (active === 0) resolve();
        });
        next(worker);
      }
    }).finally(() => {
      console.log(`solved in ${((Date.now() - started) / 1000).toFixed(1)}s with ${workers} threads`);
    });
  }

  measurements.sort((left, right) => left.index - right.index);

  const solved = measurements.filter(
    (measurement) => measurement.status === FOUND_SOLUTION && measurement.route.length > 0
  );
  const unsolved = measurements.filter((measurement) => !solved.includes(measurement));

  if (solved.length === 0) {
    console.error(
      `No level solved within ${budgetMs} ms per level. Raise ZYGOTO_SOLVE_MS and retry.`
    );
    process.exit(1);
  }

  const solutions: Record<number, MeasuredRoute[]> = {};
  const difficulty: Record<number, { score: number; moves: number; states: number }> = {};

  for (const measurement of solved) {
    solutions[measurement.index] = measurement.route;
    difficulty[measurement.index] = {
      score: scoreFor(measurement),
      moves: measurement.moves,
      states: measurement.states,
    };
  }

  const header = `/**
 * Generated by tools/build-zygoto-content.ts — do not edit by hand.
 *
 * ZYGOTO_SOLUTIONS: optimal route per level, produced by the bundled upstream
 * Snakebird solver (GameSolver.js). The Hint button replays it when the player
 * is still on the optimal line and falls back to a live search otherwise.
 *
 * ZYGOTO_DIFFICULTY: measured difficulty per level, 0-100, from the size of
 * the solver's search tree, the optimal route length and the number of sperm.
 * The daily archive shows this instead of a board-furniture estimate.
 *
 * Solved ${solved.length}/${measurements.length} levels with a ${budgetMs} ms budget each.
 */
`;

  const body = `${header}const ZYGOTO_SOLUTIONS = ${JSON.stringify(solutions)};\nconst ZYGOTO_DIFFICULTY = ${JSON.stringify(difficulty)};\n`;

  writeFileSync(OUTPUT, body, 'utf8');

  if (unsolved.length > 0) {
    console.warn(
      `\n${unsolved.length} level(s) hit the ${budgetMs} ms budget: ${unsolved
        .map((measurement) => measurement.index)
        .join(', ')}`
    );
    console.warn('Those keep the live hint search and the par-based difficulty estimate.');
    console.warn('Raise ZYGOTO_SOLVE_MS (or ZYGOTO_ONLY=...) to measure them.');
  }
  if (failures.length > 0) {
    console.warn(`\n${failures.length} worker error(s).`);
  }
  console.log(
    `\nwrote ${OUTPUT} (${solved.length} routes, ${Object.keys(difficulty).length} scores)`
  );

  if (process.env.ZYGOTO_STRICT === '1' && unsolved.length > 0) process.exit(1);
}

function describe(measurement: Measurement): string {
  if (measurement.status !== FOUND_SOLUTION) {
    return `UNSOLVED after ${measurement.ms}ms (states=${measurement.states})`;
  }
  return `score=${scoreFor(measurement)}/100 moves=${measurement.moves} states=${measurement.states} ${measurement.ms}ms`;
}
