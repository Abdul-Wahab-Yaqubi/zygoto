/**
 * Keeps the calendar deep. Reuses the solver-verified deep chambers in
 * tools/out/deep-chamber*.json, produces distinct rigid transformations of
 * each (mirrors and rotations), re-validates every one, and writes them into
 * tomorrow's slot plus the remaining future hard slots.
 *
 *   node --experimental-strip-types tools/apply-deep-boards.ts
 *
 * Every replaced board is unreleased at the time of writing. Published days are
 * never touched, and daily-02 (the first edited day) is marked boardRevision 2
 * so its saved routes and completions can never leak into the new board.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import type {
  Cell,
  ContentPuzzle,
  Direction,
  Marker,
  Membrane,
  Puzzle,
} from '../src/shared/puzzle.ts';
import {
  RULES_VERSION,
  cellKey,
  contentRevision,
  replayRoute,
  sameCell,
  step,
  validatePuzzle,
} from '../src/shared/puzzle.ts';
import { solve } from '../src/shared/solver.ts';
import { dailyBoards, practiceBoards } from '../src/server/content/puzzles.ts';

type DeepFile = {
  board: { puzzle: ContentPuzzle; shortest: number };
};

const TARGETS: readonly { index: number; title: string }[] = [
  { index: 2, title: 'The Long Thread II' },
  { index: 4, title: 'Threading Deeper' },
  { index: 10, title: 'The Long Detour' },
  { index: 14, title: 'Tailwind' },
  { index: 18, title: 'Three Locks Deep' },
  { index: 22, title: 'The Far Thread' },
  { index: 26, title: 'Long Winter Thread' },
];

const OBJECTIVE =
  'Three membranes, one tip. Cross each gate while the tip waits on its receptor, then dock at the egg.';

type Transform = {
  name: string;
  width: (width: number, height: number) => number;
  height: (width: number, height: number) => number;
  map: (cell: Cell, width: number, height: number) => Cell;
};

const TRANSFORMS: readonly Transform[] = [
  {
    name: 'identity',
    width: (width) => width,
    height: (_width, height) => height,
    map: (cell) => ({ ...cell }),
  },
  {
    name: 'mirror-x',
    width: (width) => width,
    height: (_width, height) => height,
    map: (cell, width) => ({ x: width - 1 - cell.x, y: cell.y }),
  },
  {
    name: 'mirror-y',
    width: (width) => width,
    height: (_width, height) => height,
    map: (cell, _width, height) => ({ x: cell.x, y: height - 1 - cell.y }),
  },
  {
    name: 'rotate-180',
    width: (width) => width,
    height: (_width, height) => height,
    map: (cell, width, height) => ({
      x: width - 1 - cell.x,
      y: height - 1 - cell.y,
    }),
  },
  {
    name: 'transpose',
    width: (_width, height) => height,
    height: (width) => width,
    map: (cell) => ({ x: cell.y, y: cell.x }),
  },
  {
    name: 'rotate-90',
    width: (_width, height) => height,
    height: (width) => width,
    map: (cell, _width, height) => ({ x: height - 1 - cell.y, y: cell.x }),
  },
  {
    name: 'rotate-270',
    width: (_width, height) => height,
    height: (width) => width,
    map: (cell, width) => ({ x: cell.y, y: width - 1 - cell.x }),
  },
  {
    name: 'anti-transpose',
    width: (_width, height) => height,
    height: (width) => width,
    map: (cell, width, height) => ({
      x: height - 1 - cell.y,
      y: width - 1 - cell.x,
    }),
  },
];

const edgeKey = (a: Cell, b: Cell): string => {
  const first = cellKey(a);
  const second = cellKey(b);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
};

/** True when the egg can be reached without crossing any membrane edge. */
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

const crossedMarkers = (
  puzzle: Puzzle,
  route: readonly Direction[]
): Marker[] => {
  const crossed = new Set<Marker>();
  let body = puzzle.body;
  for (const direction of route) {
    const target = step(body[0], direction);
    const tip = body[3];
    for (const membrane of puzzle.membranes) {
      const open = puzzle.receptors.some(
        (receptor) =>
          receptor.marker === membrane.marker && sameCell(receptor.cell, tip)
      );
      const forward =
        sameCell(membrane.a, body[0]) && sameCell(membrane.b, target);
      const backward =
        sameCell(membrane.b, body[0]) && sameCell(membrane.a, target);
      if ((forward || backward) && open) crossed.add(membrane.marker);
    }
    const nextHead = target;
    body = [nextHead, body[0], body[1], body[2]];
  }
  return [...crossed];
};

const transform = (puzzle: ContentPuzzle, t: Transform): ContentPuzzle => {
  const map = (cell: Cell) => t.map(cell, puzzle.width, puzzle.height);
  const sortCells = (cells: readonly Cell[]) =>
    [...cells].sort((a, b) => a.x - b.x || a.y - b.y);
  const body = puzzle.body.map(map);
  return {
    ...puzzle,
    width: t.width(puzzle.width, puzzle.height),
    height: t.height(puzzle.width, puzzle.height),
    walls: sortCells(puzzle.walls.map(map)),
    body: [body[0]!, body[1]!, body[2]!, body[3]!],
    receptors: puzzle.receptors.map((receptor) => ({
      marker: receptor.marker,
      cell: map(receptor.cell),
    })),
    membranes: puzzle.membranes.map(
      (membrane): Membrane => ({
        marker: membrane.marker,
        a: map(membrane.a),
        b: map(membrane.b),
      })
    ),
    goal:
      puzzle.goal.kind === 'fusion'
        ? {
            kind: 'fusion',
            egg: map(puzzle.goal.egg),
            dock: map(puzzle.goal.dock),
          }
        : { kind: 'reach', cell: map(puzzle.goal.cell) },
  };
};

const geometryKey = (puzzle: Puzzle): string =>
  createHash('sha256')
    .update(
      JSON.stringify({
        width: puzzle.width,
        height: puzzle.height,
        walls: puzzle.walls,
        body: puzzle.body,
        receptors: puzzle.receptors,
        membranes: puzzle.membranes,
        goal: puzzle.goal,
      })
    )
    .digest('hex')
    .slice(0, 16);

const qualify = (puzzle: ContentPuzzle): string | null => {
  const problems = validatePuzzle(puzzle);
  if (problems.length > 0) return `invalid: ${problems[0]}`;
  const result = solve(puzzle);
  if (!result.solved) return 'unsolvable';
  if (result.moves.length < 24) return `too short (${result.moves.length})`;
  if (replayRoute(puzzle, result.moves).kind !== 'won') return 'replay failed';
  if (connectedWithoutGates(puzzle)) return 'gate bypass';
  if (crossedMarkers(puzzle, result.moves).length < 3) return 'gate unused';
  return null;
};

const files = [
  'tools/out/deep-chamber.json',
  'tools/out/deep-chamber-2.json',
  'tools/out/deep-chamber-3.json',
];

const seen = new Set<string>(dailyBoards.map(geometryKey));
const pool: { puzzle: ContentPuzzle; shortest: number }[] = [];
for (const file of files) {
  const data = JSON.parse(readFileSync(file, 'utf8')) as DeepFile;
  const base = data.board.puzzle;
  for (const t of TRANSFORMS) {
    const variant = transform(base, t);
    const key = geometryKey(variant);
    if (seen.has(key)) continue;
    const problem = qualify(variant);
    if (problem) {
      console.log(`skip ${file} ${t.name}: ${problem}`);
      continue;
    }
    seen.add(key);
    pool.push({
      puzzle: variant,
      shortest: solve(variant).moves.length,
    });
  }
}

console.log(
  `usable deep variants: ${pool.length} (${pool
    .map((entry) => `${entry.puzzle.width}x${entry.puzzle.height}/${entry.shortest}`)
    .join(', ')})`
);
if (pool.length < TARGETS.length) {
  throw new Error(
    `need ${TARGETS.length} deep variants, have ${pool.length}`
  );
}

const next = [...dailyBoards];
TARGETS.forEach((target, position) => {
  const candidate = pool[position];
  const previous = next[target.index];
  if (!candidate || !previous) {
    throw new Error(`missing target slot ${target.index}`);
  }
  next[target.index] = {
    ...candidate.puzzle,
    id: previous.id,
    title: target.title,
    objective: OBJECTIVE,
    lesson: 'Daily chamber',
    difficulty: 'hard',
    tags: ['deep', 'three membranes', 'long route'],
    rulesVersion: RULES_VERSION,
  };
  // Daily 02 was published before its board was deepened; every other target
  // is still unreleased, so it keeps the original storage revision.
  if (target.index === 1 && next[target.index]!.boardRevision === undefined) {
    next[target.index]!.boardRevision = 2;
  }
  console.log(
    `${target.index + 1}. ${previous.id} ${target.title} — ${
      candidate.puzzle.width
    }x${candidate.puzzle.height} shortest ${candidate.shortest}`
  );
});

const daily02 = next[1];
if (daily02 && contentRevision(daily02) < 2) daily02.boardRevision = 2;

const hashBoard = (puzzle: ContentPuzzle): string => geometryKey(puzzle);

const CONTENT_HASH = createHash('sha256')
  .update(JSON.stringify([...next, ...practiceBoards].map(hashBoard)))
  .digest('hex')
  .slice(0, 16);

const body = `/**
 * Approved chamber manifest. SERVER ONLY: do not import this file into the
 * client bundle or expose future boards through a public endpoint.
 *
 * Generated by tools/generate-puzzles.ts and tools/build-content.ts, then
 * machine-validated by tools/validate-puzzles.ts. Dates are assigned by index
 * from START_DATE in src/shared/daily.ts; never reorder published entries.
 */
import type { ContentPuzzle } from '../../shared/puzzle';

export const CONTENT_HASH = '${CONTENT_HASH}';

export const dailyBoards: readonly ContentPuzzle[] = ${JSON.stringify(
  next,
  null,
  2
)};

export const practiceBoards: readonly ContentPuzzle[] = ${JSON.stringify(
  practiceBoards,
  null,
  2
)};
`;

writeFileSync('src/server/content/puzzles.ts', body, 'utf8');
console.log(`content hash: ${CONTENT_HASH}`);
console.log(
  `wrote src/server/content/puzzles.ts (${next.length} daily, ${practiceBoards.length} practice)`
);
