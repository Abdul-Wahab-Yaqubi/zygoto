import levelsSource from '../../../public/snakebird/js/levels/std_lvls.js?raw';
import type { ZygotoLevelOptions } from '../../shared/zygoto';

export type ZygotoLevel = {
  index: number;
  id: string;
  name: string;
  board: string;
  fallThrough: boolean;
  changeGravity: boolean;
  options: ZygotoLevelOptions;
  difficulty: 'easy' | 'medium' | 'hard';
};

type RawLevel = {
  name?: unknown;
  board?: unknown;
  fallThrough?: unknown;
  changeGravity?: unknown;
  options?: unknown;
  notFinished?: unknown;
};

const rawLevels: RawLevel[] = (() => {
  const parsed: unknown = new Function(`${levelsSource}\nreturn std_levels;`)();
  if (!Array.isArray(parsed)) throw new Error('Zygoto level source did not contain an array.');
  return parsed as RawLevel[];
})();

const countMatches = (value: string, pattern: RegExp): number =>
  (value.match(pattern) ?? []).length;

const difficultyFor = (level: RawLevel): ZygotoLevel['difficulty'] => {
  const board = typeof level.board === 'string' ? level.board : '';
  const lines = board.split(/\r?\n/).filter((line) => line.length > 0);
  const header = lines[0]?.match(/^(\d+) (\d+)$/);
  const width = header ? Number(header[2]) : (lines[0]?.length ?? 0);
  const height = header ? Number(header[1]) : lines.length;
  const options = typeof level.options === 'object' && level.options !== null
    ? level.options as Record<string, unknown>
    : {};
  const score = countMatches(board, /@/g) * 2
    + countMatches(board, /[A-U]/g) * 3
    + countMatches(board, /\|/g) * 2
    + countMatches(board, /\*/g) * 3
    + (width * height) / 90
    + (level.changeGravity === true ? 4 : 0)
    + (level.fallThrough === true ? 3 : 0)
    + (options.allowMovingWithoutSpace === true ? 4 : 0);
  if (score < 13) return 'easy';
  if (score < 24) return 'medium';
  return 'hard';
};

const normalizeOptions = (value: unknown): ZygotoLevelOptions => {
  if (typeof value !== 'object' || value === null) return {};
  const options = value as Record<string, unknown>;
  return {
    ...(options.allowMovingWithoutSpace === true ? { allowMovingWithoutSpace: true } : {}),
    ...(options.allowTailBiting === true ? { allowTailBiting: true } : {}),
  };
};

export const zygotoLevels: readonly ZygotoLevel[] = rawLevels.map((level, index) => {
  if (typeof level.name !== 'string' || typeof level.board !== 'string') {
    throw new Error(`Zygoto level ${index + 1} is malformed.`);
  }
  return {
    index,
    id: `zygoto-level-${index + 1}`,
    name: level.name,
    board: level.board,
    fallThrough: level.fallThrough === true,
    changeGravity: level.changeGravity === true,
    options: normalizeOptions(level.options),
    difficulty: difficultyFor(level),
  };
});

export const zygotoTutorialLevels = zygotoLevels.slice(0, 3);
export const zygotoDailyLevels = zygotoLevels.slice(3).filter((level) =>
  rawLevels[level.index]?.notFinished !== true
);

if (zygotoDailyLevels.length !== 49) {
  throw new Error(`Expected 49 daily Zygoto levels, found ${zygotoDailyLevels.length}.`);
}

export const ZYGOTO_PARS: Readonly<Record<number, number>> = Object.freeze({
  3: 27,
  4: 30,
  5: 24,
  6: 43,
  7: 29,
  9: 33,
  10: 35,
  11: 52,
  12: 44,
  13: 24,
  14: 34,
  16: 69,
  17: 35,
  19: 50,
  20: 39,
  21: 45,
  23: 26,
  25: 38,
  26: 49,
  29: 15,
  30: 8,
  31: 21,
  32: 42,
  33: 17,
  34: 29,
  35: 29,
  36: 16,
  37: 28,
  38: 57,
  40: 34,
  41: 42,
  42: 36,
  43: 36,
  46: 60,
});

export const zygotoParForLevel = (levelIndex: number): number | null =>
  ZYGOTO_PARS[levelIndex] ?? null;
