/**
 * Offline, seeded candidate generator for daily Tailprint chambers.
 *
 * Construction is route-first: a self-avoiding walk becomes the head's route,
 * the four-cell body is its first four cells, and the egg/dock are the route's
 * final head and tip cells. Gates are then cut into that route at a move where
 * the tip is standing on a receptor, so the crossing is genuinely timed. Walls
 * pinch the gate edge into a chokepoint, and a floor-cut test rejects boards
 * whose gates could all be walked around.
 *
 * Output is JSON for human selection; tools/build-content.ts turns the
 * selection into the server manifest. This never runs during a player request.
 *
 * Usage: node --experimental-strip-types tools/generate-puzzles.ts
 *        GEN_MS=30000 node --experimental-strip-types tools/generate-puzzles.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  DIRECTION_LABELS,
  RULES_VERSION,
  cellKey,
  move,
  openMarkers,
  replayRoute,
  sameCell,
  step,
  type Body,
  type Cell,
  type ContentPuzzle,
  type Difficulty,
  type Marker,
  type Membrane,
  type Puzzle,
} from '../src/shared/puzzle.ts';
import { solve } from '../src/shared/solver.ts';

type Candidate = {
  puzzle: ContentPuzzle;
  shortest: number;
  route: string[];
  states: number;
  membraneCrossings: number;
};

const TARGET: Record<Difficulty, number> = {
  easy: 12,
  medium: 16,
  hard: 12,
};

const rngFrom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const pick = <T>(random: () => number, items: readonly T[]): T | undefined =>
  items[Math.floor(random() * items.length)];

const NEIGHBOURS: readonly Cell[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

const inside = (width: number, height: number, cell: Cell): boolean =>
  cell.x >= 0 && cell.y >= 0 && cell.x < width && cell.y < height;

const neighboursOf = (
  cell: Cell,
  width: number,
  height: number
): Cell[] =>
  NEIGHBOURS.map((delta) => ({
    x: cell.x + delta.x,
    y: cell.y + delta.y,
  })).filter((candidate) => inside(width, height, candidate));

const mapBody = (body: Body, map: (cell: Cell) => Cell): Body => {
  const [a, b, c, d] = body;
  return [map(a), map(b), map(c), map(d)];
};

/** A self-avoiding walk of exactly `length` cells. */
const randomWalk = (
  random: () => number,
  width: number,
  height: number,
  length: number
): Cell[] | null => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const start = {
      x: Math.floor(random() * width),
      y: Math.floor(random() * height),
    };
    const walk = [start];
    while (walk.length < length) {
      const head = walk[walk.length - 1];
      if (!head) break;
      const free = neighboursOf(head, width, height).filter(
        (cell) => !walk.some((visited) => sameCell(visited, cell))
      );
      const next = pick(random, free);
      if (!next) break;
      walk.push(next);
    }
    if (walk.length === length) return walk;
  }
  return null;
};

const edgeKey = (a: Cell, b: Cell): string => {
  const first = cellKey(a);
  const second = cellKey(b);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
};

/** Floor connectivity when every membrane edge is treated as a wall. */
const floorConnectedWithoutGates = (puzzle: Puzzle): boolean => {
  const blocked = new Set(puzzle.membranes.map((m) => edgeKey(m.a, m.b)));
  const seen = new Set([cellKey(puzzle.body[0])]);
  const queue: Cell[] = [puzzle.body[0]];
  const goal =
    puzzle.goal.kind === 'fusion' ? puzzle.goal.egg : puzzle.goal.cell;
  while (queue.length > 0) {
    const cell = queue.shift();
    if (!cell) break;
    if (sameCell(cell, goal)) return true;
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const next = step(cell, direction);
      if (!inside(puzzle.width, puzzle.height, next)) continue;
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

const wallAt = (walls: Cell[], cell: Cell): boolean =>
  walls.some((wall) => sameCell(wall, cell));

const routeCrossings = (
  puzzle: Puzzle,
  route: readonly ('up' | 'down' | 'left' | 'right')[]
): number => {
  let body = puzzle.body;
  let crossings = 0;
  for (const direction of route) {
    const target = step(body[0], direction);
    const open = openMarkers(puzzle, body[3]);
    for (const membrane of puzzle.membranes) {
      const forward =
        sameCell(membrane.a, body[0]) && sameCell(membrane.b, target);
      const backward =
        sameCell(membrane.b, body[0]) && sameCell(membrane.a, target);
      if ((forward || backward) && open.includes(membrane.marker)) {
        crossings += 1;
      }
    }
    const outcome = move(puzzle, body, direction);
    if (outcome.kind === 'blocked') break;
    body = outcome.body;
    if (outcome.kind === 'won') break;
  }
  return crossings;
};

const MARKERS: readonly Marker[] = ['A', 'B'];

const buildPuzzle = (
  random: () => number,
  width: number,
  height: number,
  routeLength: number
): Puzzle | null => {
  // The body occupies walk[0..3]; the head then follows walk[4..].
  const total = routeLength + 4;
  if (total > width * height) return null;
  const walk = randomWalk(random, width, height, total);
  if (!walk) return null;

  const bodyCells = walk.slice(0, 4);
  const [b0, b1, b2, b3] = bodyCells;
  if (!b0 || !b1 || !b2 || !b3) return null;
  const body: Body = [b3, b2, b1, b0];

  const egg = walk[total - 1];
  const dock = walk[total - 4];
  if (!egg || !dock) return null;

  const membranes: Membrane[] = [];
  const receptors: { marker: Marker; cell: Cell }[] = [];
  const usedEdges = new Set<string>();
  const usedReceptors = new Set<string>(
    bodyCells.map((cell) => cellKey(cell))
  );
  usedReceptors.add(cellKey(egg));
  usedReceptors.add(cellKey(dock));

  const gateCount = random() < 0.45 ? 2 : 1;
  const gateMoves: number[] = [];
  for (let gate = 0; gate < gateCount; gate += 1) {
    // Move index t (1-based): tip sits on walk[t-1]; head crosses
    // walk[t+2] -> walk[t+3].
    const options: number[] = [];
    for (let t = 4; t <= routeLength - 1; t += 1) {
      const receptor = walk[t - 1];
      const from = walk[t + 2];
      const to = walk[t + 3];
      if (!receptor || !from || !to) continue;
      if (usedReceptors.has(cellKey(receptor))) continue;
      if (usedEdges.has(edgeKey(from, to))) continue;
      options.push(t);
    }
    const t = pick(random, options);
    if (!t) break;
    const marker = MARKERS[gate];
    const receptor = walk[t - 1];
    const from = walk[t + 2];
    const to = walk[t + 3];
    if (!marker || !receptor || !from || !to) break;
    receptors.push({ marker, cell: receptor });
    membranes.push({ marker, a: from, b: to });
    usedEdges.add(edgeKey(from, to));
    usedReceptors.add(cellKey(receptor));
    gateMoves.push(t);
  }
  if (membranes.length === 0) return null;

  const walls: Cell[] = [];
  const isRoute = (cell: Cell) =>
    walk.some((visited) => sameCell(visited, cell));

  // Pinch each gate into a corridor: wall the free neighbours of both gate
  // cells that the route does not need.
  for (const t of gateMoves) {
    for (const gateCell of [walk[t + 2], walk[t + 3]]) {
      if (!gateCell) continue;
      for (const near of neighboursOf(gateCell, width, height)) {
        if (isRoute(near)) continue;
        if (sameCell(near, egg) || sameCell(near, dock)) continue;
        if (neighboursOf(near, width, height).length <= 2) continue;
        if (!wallAt(walls, near)) walls.push(near);
      }
    }
  }

  const extraWalls = Math.floor(random() * 3);
  for (let index = 0; index < extraWalls; index += 1) {
    const candidates: Cell[] = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const cell = { x, y };
        if (isRoute(cell) || wallAt(walls, cell)) continue;
        if (sameCell(cell, egg) || sameCell(cell, dock)) continue;
        candidates.push(cell);
      }
    }
    const cell = pick(random, candidates);
    if (cell) walls.push(cell);
  }

  return {
    id: 'candidate',
    title: 'Candidate',
    objective: 'Reach the egg with the tail tip on the dock.',
    lesson: 'Daily chamber',
    width,
    height,
    walls,
    body,
    receptors,
    membranes,
    goal: { kind: 'fusion', egg, dock },
  };
};

const transform = (puzzle: Puzzle, variant: number): Puzzle => {
  const w = puzzle.width;
  const h = puzzle.height;
  const swapped = variant >= 4;
  const map = (cell: Cell): Cell => {
    switch (variant) {
      case 0:
        return { x: cell.x, y: cell.y };
      case 1:
        return { x: w - 1 - cell.x, y: cell.y };
      case 2:
        return { x: cell.x, y: h - 1 - cell.y };
      case 3:
        return { x: w - 1 - cell.x, y: h - 1 - cell.y };
      case 4:
        return { x: h - 1 - cell.y, y: cell.x };
      case 5:
        return { x: cell.y, y: cell.x };
      case 6:
        return { x: h - 1 - cell.y, y: w - 1 - cell.x };
      default:
        return { x: cell.y, y: w - 1 - cell.x };
    }
  };
  return {
    ...puzzle,
    width: swapped ? h : w,
    height: swapped ? w : h,
    walls: puzzle.walls.map(map),
    body: mapBody(puzzle.body, map),
    receptors: puzzle.receptors.map((receptor) => ({
      ...receptor,
      cell: map(receptor.cell),
    })),
    membranes: puzzle.membranes.map((membrane) => ({
      ...membrane,
      a: map(membrane.a),
      b: map(membrane.b),
    })),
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

const signature = (puzzle: Puzzle): string => {
  let best: string | null = null;
  for (let variant = 0; variant < 8; variant += 1) {
    const rotated = transform(puzzle, variant);
    const key = JSON.stringify({
      width: rotated.width,
      height: rotated.height,
      walls: rotated.walls.map(cellKey).sort(),
      body: rotated.body.map(cellKey),
      receptors: rotated.receptors
        .map((receptor) => `${receptor.marker}:${cellKey(receptor.cell)}`)
        .sort(),
      membranes: rotated.membranes
        .map((membrane) => `${membrane.marker}:${edgeKey(membrane.a, membrane.b)}`)
        .sort(),
      goal:
        rotated.goal.kind === 'fusion'
          ? `f:${cellKey(rotated.goal.egg)}:${cellKey(rotated.goal.dock)}`
          : `r:${cellKey(rotated.goal.cell)}`,
    });
    if (best === null || key < best) best = key;
  }
  return best ?? '';
};

const classify = (shortest: number): Difficulty => {
  if (shortest <= 10) return 'easy';
  if (shortest <= 15) return 'medium';
  return 'hard';
};

const describe = (puzzle: Puzzle, shortest: number): string[] => {
  const tags = [
    `${puzzle.membranes.length} membrane${puzzle.membranes.length === 1 ? '' : 's'}`,
  ];
  if (shortest >= 16) tags.push('long route');
  if (puzzle.walls.length >= 5) tags.push('tight corners');
  return tags;
};

const main = () => {
  const random = rngFrom(20261120);
  const kept: Candidate[] = [];
  const seen = new Set<string>();
  const started = Date.now();
  const limitMs = Number(process.env.GEN_MS ?? 120_000);
  const rejected: Record<string, number> = {};
  const reject = (reason: string) => {
    rejected[reason] = (rejected[reason] ?? 0) + 1;
  };

  let attempts = 0;
  const isFull = () =>
    kept.filter((entry) => entry.puzzle.difficulty === 'easy').length >=
      TARGET.easy &&
    kept.filter((entry) => entry.puzzle.difficulty === 'medium').length >=
      TARGET.medium &&
    kept.filter((entry) => entry.puzzle.difficulty === 'hard').length >=
      TARGET.hard;

  while (Date.now() - started < limitMs && !isFull()) {
    attempts += 1;
    if (attempts > 500_000) break;
    const width = random() < 0.7 ? 5 : 6;
    const height = random() < 0.7 ? 5 : 6;
    const maxRoute = Math.min(20, width * height - 5);
    const routeLength = 6 + Math.floor(random() * (maxRoute - 6));

    const base = buildPuzzle(random, width, height, routeLength);
    if (!base) {
      reject('malformed');
      continue;
    }

    const result = solve(base);
    if (!result.solved) {
      reject('unsolvable');
      continue;
    }
    const shortest = result.moves.length;
    if (shortest < 8) {
      reject('too-short');
      continue;
    }

    const replay = replayRoute(base, result.moves);
    if (replay.kind !== 'won') {
      reject('replay');
      continue;
    }

    if (floorConnectedWithoutGates(base)) {
      reject('gate-bypassable');
      continue;
    }

    const crossings = routeCrossings(base, result.moves);
    if (crossings < 1) {
      reject('no-timed-crossing');
      continue;
    }

    const difficulty = classify(shortest);
    if (
      kept.filter((entry) => entry.puzzle.difficulty === difficulty).length >=
      TARGET[difficulty]
    ) {
      reject('bucket-full');
      continue;
    }

    const key = signature(base);
    if (seen.has(key)) {
      reject('duplicate');
      continue;
    }
    seen.add(key);

    const puzzle: ContentPuzzle = {
      ...base,
      id: `daily-${kept.length + 1}`,
      title: 'Untitled chamber',
      difficulty,
      tags: describe(base, shortest),
      rulesVersion: RULES_VERSION,
    };

    kept.push({
      puzzle,
      shortest,
      route: result.moves.map((direction) => DIRECTION_LABELS[direction]),
      states: result.statesExplored,
      membraneCrossings: crossings,
    });

    if (kept.length % 5 === 0) {
      console.log(`kept ${kept.length} after ${attempts} attempts`);
    }
  }

  mkdirSync('tools/out', { recursive: true });
  writeFileSync(
    'tools/out/generated-boards.json',
    `${JSON.stringify({ attempts, boards: kept }, null, 2)}\n`,
    'utf8'
  );

  const counts: Record<string, number> = {};
  for (const entry of kept) {
    counts[entry.puzzle.difficulty] =
      (counts[entry.puzzle.difficulty] ?? 0) + 1;
  }
  console.log(`attempts: ${attempts}`);
  console.log('rejections:', rejected);
  console.log(`kept: ${kept.length}`, counts);
  console.log('wrote tools/out/generated-boards.json');
};

main();
