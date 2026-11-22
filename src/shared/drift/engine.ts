import {
  DIRECTION_STEP,
  type Direction,
  type DriftLevel,
  type DriftState,
  type StepResult,
  type Vec,
} from './types.ts';

export const sameCell = (a: Vec, b: Vec): boolean => a.x === b.x && a.y === b.y;

export const cellKey = (cell: Vec): string => `${cell.x},${cell.y}`;

const keySet = (cells: readonly Vec[]): Set<string> =>
  new Set(cells.map(cellKey));

const copyBody = (body: readonly Vec[]): Vec[] =>
  body.map((part) => ({ x: part.x, y: part.y }));

export const initialState = (level: DriftLevel): DriftState => ({
  body: copyBody(level.start),
  fruits: level.fruits.map((fruit) => ({ x: fruit.x, y: fruit.y })),
  dead: null,
  won: false,
  moves: 0,
});

const inBounds = (level: DriftLevel, cell: Vec): boolean =>
  cell.x >= 0 &&
  cell.y >= 0 &&
  cell.x < level.width &&
  cell.y < level.height;

const supported = (
  level: DriftLevel,
  body: readonly Vec[],
  walls: Set<string>
): boolean =>
  body.some((part) => {
    const below = { x: part.x, y: part.y + 1 };
    return inBounds(level, below) && walls.has(cellKey(below));
  });

const onSpike = (body: readonly Vec[], spikes: Set<string>): boolean =>
  body.some((part) => spikes.has(cellKey(part)));

const bodyAt = (body: readonly Vec[], cell: Vec): boolean =>
  body.some((part) => sameCell(part, cell));

/**
 * Resolve the move and then let gravity pull the whole chain down until at
 * least one segment rests on terrain. The chain falls as one piece, which is
 * how a Snakebird-style body behaves in the reference implementation.
 */
export const step = (
  level: DriftLevel,
  state: DriftState,
  direction: Direction
): StepResult => {
  if (state.dead || state.won) {
    return { state, frames: [], moved: false, ate: false };
  }
  const walls = keySet(level.walls);
  const spikes = keySet(level.spikes);
  const delta = DIRECTION_STEP[direction];
  const head = state.body[0];
  if (!head) return { state, frames: [], moved: false, ate: false };
  const nextHead = { x: head.x + delta.x, y: head.y + delta.y };

  if (!inBounds(level, nextHead) || walls.has(cellKey(nextHead))) {
    return { state, frames: [], moved: false, ate: false };
  }
  if (bodyAt(state.body, nextHead)) {
    return { state, frames: [], moved: false, ate: false };
  }

  const fruitIndex = state.fruits.findIndex((fruit) =>
    sameCell(fruit, nextHead)
  );
  const ate = fruitIndex >= 0;
  const body = [nextHead, ...copyBody(state.body)];
  if (!ate) body.pop();
  const fruits = ate
    ? state.fruits.filter((_, index) => index !== fruitIndex)
    : state.fruits;

  const frames: Vec[][] = [copyBody(body)];
  let dead: DriftState['dead'] = null;

  for (let fall = 0; fall < level.height + 2; fall += 1) {
    if (body.some((part) => !inBounds(level, part))) {
      dead = 'void';
      break;
    }
    if (onSpike(body, spikes)) {
      dead = 'spike';
      break;
    }
    const headCell = body[0];
    const reachedExit = headCell ? sameCell(headCell, level.exit) : false;
    if (reachedExit && fruits.length === 0) {
      return {
        state: {
          body,
          fruits,
          dead: null,
          won: true,
          moves: state.moves + 1,
        },
        frames,
        moved: true,
        ate,
      };
    }
    if (supported(level, body, walls)) break;
    for (const part of body) part.y += 1;
    frames.push(copyBody(body));
  }

  return {
    state: {
      body,
      fruits,
      dead,
      won: false,
      moves: state.moves + 1,
    },
    frames,
    moved: true,
    ate,
  };
};

export const levelFromAscii = (
  meta: Omit<DriftLevel, 'width' | 'height' | 'walls' | 'spikes' | 'fruits' | 'exit' | 'start'>,
  rows: readonly string[]
): DriftLevel => {
  const height = rows.length;
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const walls: Vec[] = [];
  const spikes: Vec[] = [];
  const fruits: Vec[] = [];
  let exit: Vec | null = null;
  let head: Vec | null = null;

  rows.forEach((row, y) => {
    for (let x = 0; x < width; x += 1) {
      const char = row[x] ?? '.';
      if (char === '#') walls.push({ x, y });
      if (char === '^') spikes.push({ x, y });
      if (char === '@') fruits.push({ x, y });
      if (char === 'X') exit = { x, y };
      if (char === 'H') head = { x, y };
    }
  });

  if (!head || !exit) throw new Error('Level needs a head and an exit');
  if (!rows.some((row) => row.includes('o'))) {
    throw new Error('Level needs snake body cells');
  }

  // Read the body in order by walking from the head through adjacent 'o'
  // cells. Each step must be orthogonal and not reuse a cell.
  const body: Vec[] = [head];
  const used = new Set([cellKey(head)]);
  const at = (cell: Vec): string =>
    cell.y >= 0 && cell.y < height && cell.x >= 0 && cell.x < width
      ? (rows[cell.y]?.[cell.x] ?? '.')
      : '#';
  while (body.length < 64) {
    const tail = body[body.length - 1];
    if (!tail) break;
    const next = [
      { x: tail.x + 1, y: tail.y },
      { x: tail.x - 1, y: tail.y },
      { x: tail.x, y: tail.y + 1 },
      { x: tail.x, y: tail.y - 1 },
    ].find((cell) => at(cell) === 'o' && !used.has(cellKey(cell)));
    if (!next) break;
    body.push(next);
    used.add(cellKey(next));
  }

  const bodyCells = rows.reduce(
    (count, row) => count + [...row].filter((char) => char === 'o').length,
    0
  );
  if (body.length - 1 !== bodyCells) {
    throw new Error(`Body is not a single chain (${body.length - 1}/${bodyCells})`);
  }

  return {
    ...meta,
    width,
    height,
    walls,
    spikes,
    fruits,
    exit,
    start: body,
  };
};
