import { context, redis } from '@devvit/web/server';
import type { ContentPuzzle } from '../../shared/puzzle';
import {
  START_DATE,
  addDays,
  dateForIndex,
  dayIndex,
  isDateKey,
  isEligibleDate,
  parseDateKey,
  todayKey,
} from '../../shared/daily';
import { dailyBoards, practiceBoards, CONTENT_HASH } from '../content/puzzles';

export type GameMode = 'daily' | 'archive' | 'preview';

export type ResolvedBoard = {
  mode: GameMode;
  date: string;
  puzzle: ContentPuzzle;
  saveable: boolean;
  postId: string | null;
  postUrl: string | null;
};

export const totalDays = dailyBoards.length;

export const boardForDate = (date: string): ContentPuzzle | null => {
  const index = dayIndex(date);
  if (index === null || index < 0 || index >= dailyBoards.length) return null;
  return dailyBoards[index] ?? null;
};

export const boardForToday = (now: Date): ContentPuzzle | null =>
  boardForDate(todayKey(now));

/** Last date that has released content, clamped to today. */
export const lastReleasedDate = (now: Date): string => {
  const index = dayIndex(todayKey(now));
  if (index === null || index < 0) return START_DATE;
  return dateForIndex(Math.min(index, dailyBoards.length - 1));
};

export const contentHash = CONTENT_HASH;
export { practiceBoards };

const postUrlFor = (postId: string | null): string | null => {
  if (!postId) return null;
  return `https://www.reddit.com/r/${context.subredditName}/comments/${postId}`;
};

const postDataDate = (): string | null => {
  const data = context.postData;
  if (!data) return null;
  const date = data.date;
  if (typeof date !== 'string' || !isDateKey(date)) return null;
  const puzzleId = data.puzzleId;
  const board = boardForDate(date);
  if (!board) return null;
  if (typeof puzzleId === 'string' && puzzleId !== board.id) return null;
  return date;
};

const mappedPostDate = async (postId: string): Promise<string | null> => {
  try {
    const date = await redis.hGet(`post:${postId}`, 'date');
    if (!date || !isDateKey(date)) return null;
    return date;
  } catch (error) {
    console.error('post mapping lookup failed', error);
    return null;
  }
};

/**
 * Binds the request to a date. A post's immutable metadata wins; an old post
 * stays that old puzzle. Without a mapping the game is a non-scoring preview.
 */
export const resolveBoard = async (
  now: Date,
  requestedDate: string | null
): Promise<ResolvedBoard | null> => {
  const postId = context.postId ?? null;
  const fromPost = postDataDate() ?? (postId ? await mappedPostDate(postId) : null);
  const candidate =
    requestedDate !== null && isDateKey(requestedDate) ? requestedDate : fromPost;
  const today = todayKey(now);

  if (candidate === null) {
    const board = boardForToday(now);
    if (!board) return null;
    return {
      mode: 'preview',
      date: today,
      puzzle: board,
      saveable: false,
      postId,
      postUrl: postUrlFor(postId),
    };
  }

  const board = boardForDate(candidate);
  if (!board) return null;
  if (candidate > today) return null;

  // Yesterday remains scoreable during the 10-minute UTC grace window.
  const mode: GameMode =
    candidate === today || isEligibleDate(candidate, now) ? 'daily' : 'archive';
  return {
    mode,
    date: candidate,
    puzzle: board,
    saveable: mode === 'daily',
    postId,
    postUrl: postUrlFor(postId),
  };
};

export const dateRange = (): { first: string; last: string } => ({
  first: START_DATE,
  last: dateForIndex(dailyBoards.length - 1),
});

export const isNextDay = (date: string, previous: string): boolean =>
  addDays(previous, 1) === date;

export const dateIsInManifest = (date: string): boolean => {
  const parsed = parseDateKey(date);
  return parsed !== null && boardForDate(date) !== null;
};
