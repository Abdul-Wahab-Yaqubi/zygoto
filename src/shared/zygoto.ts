import {
  addDays,
  isDateKey,
  nextResetAt,
  parseDateKey,
  todayKey,
} from './daily.ts';

export const ZYGOTO_START_DATE = '2026-11-29';
export const ZYGOTO_TUTORIAL_COUNT = 3;
export const ZYGOTO_DAILY_POOL_SIZE = 49;
export const ZYGOTO_RULES_VERSION = 1;
export const ZYGOTO_MAX_MOVES = 2048;

export type ZygotoDirection = 'left' | 'right' | 'up' | 'down';

export type ZygotoMove = {
  snake: string;
  direction: ZygotoDirection;
};

export type ZygotoLevelOptions = {
  allowMovingWithoutSpace?: boolean;
  allowTailBiting?: boolean;
};

export type ZygotoPuzzle = {
  id: string;
  date: string;
  dayNumber: number;
  levelIndex: number;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  par: number | null;
  board: string;
  fallThrough: boolean;
  changeGravity: boolean;
  options: ZygotoLevelOptions;
};

export type ZygotoProgress = {
  moves: readonly ZygotoMove[];
  revision: number;
  completed: boolean;
  best: number | null;
  elapsedMs: number | null;
  grade: string | null;
  startedAt: string | null;
};

export type ZygotoCommunityBucket = {
  moves: number;
  count: number;
};

export type ZygotoCommunitySummary = {
  finishers: number;
  buckets: readonly ZygotoCommunityBucket[];
  yourBest: number | null;
};

export type ZygotoLeaderboardEntry = {
  rank: number;
  username: string;
  moves: number;
  elapsedMs: number;
  grade: string;
};

export type ZygotoLeaderboardResponse = {
  type: 'leaderboard';
  entries: readonly ZygotoLeaderboardEntry[];
  yourEntry: ZygotoLeaderboardEntry | null;
};

export type ZygotoArchiveEntry = {
  date: string;
  dayNumber: number;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  completed: boolean;
  best: number | null;
};

export type ZygotoArchiveResponse = {
  type: 'archive';
  entries: readonly ZygotoArchiveEntry[];
};

export type ZygotoInitResponse = {
  type: 'init';
  status: 'ready' | 'unavailable';
  mode: 'daily' | 'archive';
  date: string | null;
  dayNumber: number | null;
  puzzle: ZygotoPuzzle | null;
  serverTime: string;
  resetAt: string;
  signedIn: boolean;
  saveable: boolean;
  progress: ZygotoProgress | null;
  community: ZygotoCommunitySummary | null;
  streak: number;
  bestStreak: number;
  postId: string | null;
  postUrl: string | null;
  canShare: boolean;
};

export type ZygotoVisitResponse = {
  type: 'visit';
  streak: number;
  bestStreak: number;
};

export type ZygotoProgressResponse = {
  type: 'progress';
  revision: number;
  savedAt: string;
};

export type ZygotoCompleteResponse = {
  type: 'complete';
  verified: true;
  scored: boolean;
  moves: number;
  par: number | null;
  best: number;
  elapsedMs: number;
  grade: string;
  streak: number;
  bestStreak: number;
  progress: ZygotoProgress;
  community: ZygotoCommunitySummary;
  canShare: boolean;
};

export type ZygotoShareResponse = {
  type: 'share';
  shared: boolean;
  commentId: string | null;
};

export type ZygotoTutorialLevel = {
  index: number;
  title: string;
  board: string;
  fallThrough: boolean;
  changeGravity: boolean;
  options: ZygotoLevelOptions;
};

export type ZygotoTutorialResponse = {
  type: 'tutorial';
  levels: readonly ZygotoTutorialLevel[];
};

export type ZygotoStartResponse = {
  type: 'start';
  startedAt: string;
  elapsedMs: number;
  revision: number;
  streak: number;
  bestStreak: number;
};

export type ZygotoConflictResponse = {
  status: 'conflict';
  saved: ZygotoProgress;
};

export type ZygotoApiError = {
  status: 'error';
  code:
    | 'invalid'
    | 'conflict'
    | 'unavailable'
    | 'unauthenticated'
    | 'rate-limited'
    | 'not-eligible';
  message: string;
};

const positiveMod = (value: number, modulus: number): number =>
  ((value % modulus) + modulus) % modulus;

export const zygotoDayIndex = (date: string): number | null => {
  const parsed = parseDateKey(date);
  const start = parseDateKey(ZYGOTO_START_DATE);
  if (!parsed || !start) return null;
  return Math.round((parsed.getTime() - start.getTime()) / 86_400_000);
};

export const zygotoDateForIndex = (index: number): string =>
  addDays(ZYGOTO_START_DATE, index);

export const zygotoDayNumber = (date: string): number | null => {
  const index = zygotoDayIndex(date);
  return index === null || index < 0 ? null : index + 1;
};

export const zygotoPoolIndexForDate = (date: string): number | null => {
  const index = zygotoDayIndex(date);
  if (index === null || index < 0) return null;
  return positiveMod(index * 17, ZYGOTO_DAILY_POOL_SIZE);
};

export const isReleasedZygotoDate = (date: string, now: Date = new Date()): boolean => {
  if (!isDateKey(date)) return false;
  const index = zygotoDayIndex(date);
  return index !== null && index >= 0 && date <= todayKey(now);
};

export const zygotoResetAt = (now: Date = new Date()): string =>
  nextResetAt(now).toISOString();

export const gradeForMoves = (moves: number, par: number | null): string => {
  if (par === null || !Number.isFinite(par) || par <= 0) return 'Finisher';
  if (moves <= par) return 'Perfect';
  if (moves <= Math.ceil(par * 1.15)) return 'Brilliant';
  if (moves <= Math.ceil(par * 1.35)) return 'Great';
  return 'Finisher';
};

export const nextVisitStreak = (
  previousStreak: number,
  lastDate: string | null,
  date: string
): number => {
  if (lastDate === date) return Math.max(1, previousStreak);
  if (lastDate === addDays(date, -1)) return previousStreak + 1;
  return 1;
};

export const isZygotoDirection = (value: unknown): value is ZygotoDirection =>
  value === 'left' || value === 'right' || value === 'up' || value === 'down';

export const isZygotoMove = (value: unknown): value is ZygotoMove => {
  if (typeof value !== 'object' || value === null) return false;
  if (!('snake' in value) || typeof value.snake !== 'string') return false;
  if (!/^[A-U]$/.test(value.snake)) return false;
  return 'direction' in value && isZygotoDirection(value.direction);
};

export const parseZygotoMoves = (value: unknown): ZygotoMove[] | null => {
  if (!Array.isArray(value) || value.length > ZYGOTO_MAX_MOVES) return null;
  if (!value.every(isZygotoMove)) return null;
  return value;
};
