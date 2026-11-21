/**
 * Offline design search for one deliberately deep practice chamber.
 *
 * The daily generator targets 5x5/6x6 boards of 8-20 moves. This search builds
 * a much larger route-first board on 7x7/8x8 with three independent gate
 * markers, then keeps only boards whose true shortest route is long, whose
 * every gate is crossed in that route, and whose state graph contains many
 * reachable dead ends (positions from which the egg can no longer be reached).
 *
 * Dead ends are the honest proxy for planning time: they force the player to
 * look ahead instead of pushing toward the egg and correcting locally.
 *
 * Usage: DEEP_MS=120000 node --experimental-strip-types tools/design-deep-chamber.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  DIRECTIONS,
  RULES_VERSION,
  cellKey,
  move,
  openMarkers,
  replayRoute,
  sameCell,
  step,
  validatePuzzle,
  type Body,
  type Cell,
  type ContentPuzzle,
  type Direction,
  type Marker,
  type Membrane,
  type Puzzle,
} from '../src/shared/puzzle.ts';
import { solve } from '../src/shared/solver.ts';

type Candidate = {
  puzzle: ContentPuzzle;
  shortest: number;
  route: Direction[];
  states: number;
  deadRatio: number;
  walls: number;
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

const neighboursOf = (cell: Cell, width: number, height: number): Cell[] =>
  NEIGHBOURS.map((delta) => ({ x: cell.x + delta.x, y: cell.y + delta.y })).filter(
    (candidate) => inside(width, height, candidate)
  );

/**
 * Warnsdorff-guided backtracking walk. A long random walk traps itself almost
 * immediately; preferring the neighbour with the fewest remaining exits keeps
 * the unvisited region connected and reaches 30-45 cells on a 7x7/8x8 board.
 */
const randomWalk = (
  random: () => number,
  width: number,
  height: number,
  length: number
): Cell[] | null => {
  const walk: Cell[] = [];
  const visited = new Set<string>();
  let steps = 0;

  const freeNeighbours = (cell: Cell): Cell[] =>
    neighboursOf(cell, width, height).filter(
      (candidate) => !visited.has(cellKey(candidate))
    );

  const visit = (cell: Cell): boolean => {
    steps += 1;
    if (steps > 60_000) return false;
    visited.add(cellKey(cell));
    walk.push(cell);
    if (walk.length === length) return true;

    const options = freeNeighbours(cell)
      .map((candidate) => ({
        candidate,
        rank: freeNeighbours(candidate).length + random() * 0.9,
      }))
      .sort((left, right) => left.rank - right.rank);

    for (const option of options) {
      if (visit(option.candidate)) return true;
    }

    walk.pop();
    visited.delete(cellKey(cell));
    return false;
  };

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const start = {
      x: Math.floor(random() * width),
      y: Math.floor(random() * height),
    };
    steps = 0;
    if (visit(start)) return walk;
    walk.length = 0;
    visited.clear();
  }
  return null;
};

const edgeKey = (a: Cell, b: Cell): string => {
  const first = cellKey(a);
  const second = cellKey(b);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
};

const floorConnectedWithoutGates = (puzzle: Puzzle): boolean => {
  const blocked = new Set(puzzle.membranes.map((m) => edgeKey(m.a, m.b)));
  const goal = puzzle.goal.kind === 'fusion' ? puzzle.goal.egg : puzzle.goal.cell;
  const seen = new Set([cellKey(puzzle.body[0])]);
  const queue: Cell[] = [puzzle.body[0]];
  while (queue.length > 0) {
    const cell = queue.shift();
    if (!cell) break;
    if (sameCell(cell, goal)) return true;
    for (const direction of DIRECTIONS) {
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

const crossingMarkers = (
  puzzle: Puzzle,
  route: readonly Direction[]
): Marker[] => {
  const crossed = new Set<Marker>();
  let body = puzzle.body;
  for (const direction of route) {
    const target = step(body[0], direction);
    const open = openMarkers(puzzle, body[3]);
    for (const membrane of puzzle.membranes) {
      const forward =
        sameCell(membrane.a, body[0]) && sameCell(membrane.b, target);
      const backward =
        sameCell(membrane.b, body[0]) && sameCell(membrane.a, target);
      if ((forward || backward) && open.includes(membrane.marker)) {
        crossed.add(membrane.marker);
      }
    }
    const outcome = move(puzzle, body, direction);
    if (outcome.kind === 'blocked') break;
    body = outcome.body;
    if (outcome.kind === 'won') break;
  }
  return [...crossed];
};

const keyOf = (body: Body): string => body.map(cellKey).join('>');

/**
 * Reachable-state graph + reverse reachability from winning states. The ratio
 * of reachable states that cannot win is the dead-end pressure of the board.
 */
const deadEndRatio = (puzzle: Puzzle): number => {
  const forward = new Map<string, string[]>();
  const reverse = new Map<string, string[]>();
  const start = keyOf(puzzle.body);
  const queue: Body[] = [puzzle.body];
  const seen = new Set([start]);
  const winning: string[] = [];

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const body = queue[cursor];
    if (!body) break;
    const key = keyOf(body);
    const successors: string[] = [];
    for (const direction of DIRECTIONS) {
      const outcome = move(puzzle, body, direction);
      if (outcome.kind === 'blocked') continue;
      const nextKey = keyOf(outcome.body);
      successors.push(nextKey);
      const parents = reverse.get(nextKey) ?? [];
      parents.push(key);
      reverse.set(nextKey, parents);
      if (outcome.kind === 'won') {
        if (!winning.includes(nextKey)) winning.push(nextKey);
        continue;
      }
      if (!seen.has(nextKey)) {
        seen.add(nextKey);
        queue.push(outcome.body);
      }
    }
    forward.set(key, successors);
  }

  const canWin = new Set(winning);
  const back = [...winning];
  for (let cursor = 0; cursor < back.length; cursor += 1) {
    const key = back[cursor];
    if (!key) continue;
    for (const parent of reverse.get(key) ?? []) {
      if (canWin.has(parent)) continue;
      canWin.add(parent);
      back.push(parent);
    }
  }

  const total = seen.size;
  if (total === 0) return 0;
  return 1 - canWin.size / total;
};

const wallAt = (walls: Cell[], cell: Cell): boolean =>
  walls.some((wall) => sameCell(wall, cell));

const buildPuzzle = (
  random: () => number,
  width: number,
  height: number,
  routeLength: number
): Puzzle | null => {
  const total = routeLength + 4;
  if (total > width * height) return null;
  const walk = randomWalk(random, width, height, total);
  if (!walk) return null;

  const [b0, b1, b2, b3] = walk;
  if (!b0 || !b1 || !b2 || !b3) return null;
  const body: Body = [b3, b2, b1, b0];
  const egg = walk[total - 1];
  const dock = walk[total - 4];
  if (!egg || !dock) return null;

  const markers: Marker[] = ['A', 'B', 'C'];
  const membranes: Membrane[] = [];
  const receptors: { marker: Marker; cell: Cell }[] = [];
  const usedEdges = new Set<string>();
  const usedReceptors = new Set<string>(
    [...body, egg, dock].map(cellKey)
  );

  // The egg may have only one open neighbour. Otherwise the final gate could
  // be walked around and the board would have no forced cut.
  const eggNeighbours = neighboursOf(egg, width, height).filter(
    (near) => !sameCell(near, walk[total - 2])
  );
  if (eggNeighbours.some((near) => walk.some((cell) => sameCell(cell, near)))) {
    return null;
  }

  // Gate A and B sit far apart on the route, so each is timed separately.
  const options: number[] = [];
  for (let t = 8; t <= routeLength - 3; t += 1) options.push(t);
  const chosen: number[] = [];
  for (let gate = 0; gate < 2; gate += 1) {
    const candidates = options.filter(
      (t) => chosen.every((other) => Math.abs(other - t) >= 6)
    );
    const t = pick(random, candidates);
    if (t === undefined) return null;
    chosen.push(t);
  }
  chosen.sort((left, right) => left - right);

  for (const [index, t] of chosen.entries()) {
    const marker = markers[index];
    const receptor = walk[t - 1];
    const from = walk[t + 2];
    const to = walk[t + 3];
    if (!marker || !receptor || !from || !to) return null;
    const key = cellKey(receptor);
    if (usedReceptors.has(key)) return null;
    const edge = edgeKey(from, to);
    if (usedEdges.has(edge)) return null;
    usedReceptors.add(key);
    usedEdges.add(edge);
    receptors.push({ marker, cell: receptor });
    membranes.push({ marker, a: from, b: to });
  }

  // Gate C is the egg's only entrance, so every route must time it.
  const finalReceptor = walk[routeLength - 1];
  const finalFrom = walk[total - 2];
  if (!finalReceptor || !finalFrom) return null;
  if (usedReceptors.has(cellKey(finalReceptor))) return null;
  usedReceptors.add(cellKey(finalReceptor));
  receptors.push({ marker: 'C', cell: finalReceptor });
  membranes.push({ marker: 'C', a: finalFrom, b: egg });

  if (membranes.length < 3) return null;

  const walls: Cell[] = [];
  const isRoute = (cell: Cell) => walk.some((visited) => sameCell(visited, cell));

  // Pinch every gate edge into a corridor.
  for (let index = 0; index < chosen.length; index += 1) {
    const t = chosen[index];
    if (t === undefined) continue;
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

  // Wall the egg's other neighbours so gate C is the only entrance.
  for (const near of eggNeighbours) {
    if (!wallAt(walls, near)) walls.push(near);
  }

  // A few extra interior walls turn open floor into one-cell corridors.
  const extra = 2 + Math.floor(random() * 5);
  for (let index = 0; index < extra; index += 1) {
    const candidates: Cell[] = [];
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const cell = { x, y };
        if (isRoute(cell) || wallAt(walls, cell)) continue;
        candidates.push(cell);
      }
    }
    const cell = pick(random, candidates);
    if (cell) walls.push(cell);
  }

  return {
    id: 'deep-chamber',
    title: 'The Long Thread',
    objective:
      'Three membranes, one tip. Cross each gate while the tip waits on its receptor, then dock at the egg.',
    lesson: 'Deep chamber',
    width,
    height,
    walls,
    body,
    receptors,
    membranes,
    goal: { kind: 'fusion', egg, dock },
  };
};

const main = () => {
  const random = rngFrom(Number(process.env.DEEP_SEED ?? 20261121));
  const started = Date.now();
  const limitMs = Number(process.env.DEEP_MS ?? 120_000);
  const minShortest = Number(process.env.DEEP_MIN ?? 26);
  const rejected: Record<string, number> = {};
  const reject = (reason: string) => {
    rejected[reason] = (rejected[reason] ?? 0) + 1;
  };
  let attempts = 0;
  let best: Candidate | null = null;
  let longestSeen = 0;
  let qualified = 0;

  while (Date.now() - started < limitMs) {
    attempts += 1;
    const width = random() < 0.5 ? 7 : 8;
    const height = random() < 0.5 ? 7 : 8;
    const routeLength = 26 + Math.floor(random() * 12);
    const base = buildPuzzle(random, width, height, routeLength);
    if (!base) {
      reject('malformed');
      continue;
    }
    if (validatePuzzle(base).length > 0) {
      reject('invalid');
      continue;
    }

    const result = solve(base);
    if (!result.solved) {
      reject('unsolvable');
      continue;
    }
    if (result.moves.length > longestSeen) {
      longestSeen = result.moves.length;
      console.log(`longest so far: ${result.moves.length} (${width}x${height})`);
    }
    if (result.moves.length < minShortest) {
      reject('too-short');
      continue;
    }
    if (replayRoute(base, result.moves).kind !== 'won') {
      reject('replay');
      continue;
    }
    if (floorConnectedWithoutGates(base)) {
      reject('gate-bypassable');
      continue;
    }
    if (crossingMarkers(base, result.moves).length < 3) {
      reject('gate-unused');
      continue;
    }

    qualified += 1;
    const dead = deadEndRatio(base);
    const score = result.moves.length + dead * 120 + base.walls.length * 0.3;
    const previous = best
      ? best.shortest + best.deadRatio * 120 + best.walls * 0.3
      : -Infinity;
    if (score > previous) {
      const puzzle: ContentPuzzle = {
        ...base,
        difficulty: 'hard',
        tags: ['deep', 'three membranes', 'long route'],
        rulesVersion: RULES_VERSION,
      };
      best = {
        puzzle,
        shortest: result.moves.length,
        route: result.moves,
        states: result.statesExplored,
        deadRatio: dead,
        walls: base.walls.length,
      };
      console.log(
        `new best: ${puzzle.width}x${puzzle.height} shortest=${result.moves.length} dead=${(
          dead * 100
        ).toFixed(1)}% walls=${base.walls.length} states=${result.statesExplored} after ${attempts} attempts`
      );
    }
  }

  console.log(`\nattempts: ${attempts}`);
  console.log(`longest shortest route seen: ${longestSeen}`);
  console.log(`qualified (length+gates): ${qualified}`);
  console.log('rejections:', rejected);
  if (!best) {
    console.error('no candidate met the depth floor');
    process.exit(1);
  }
  console.log(
    `best: ${best.puzzle.width}x${best.puzzle.height} shortest=${best.shortest} dead=${(
      best.deadRatio * 100
    ).toFixed(1)}% route=${best.route.join(',')}`
  );

  mkdirSync('tools/out', { recursive: true });
  const outPath = process.env.DEEP_OUT ?? 'tools/out/deep-chamber.json';
  writeFileSync(
    outPath,
    `${JSON.stringify({ meta: { attempts, qualified, deadlineMs: limitMs }, board: best }, null, 2)}\n`,
    'utf8'
  );
  console.log(`wrote ${outPath}`);
};

main();
