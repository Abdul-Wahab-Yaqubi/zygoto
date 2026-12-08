import { context } from '@devvit/web/server';
import { todayKey } from '../../shared/daily';
import {
  isReleasedZygotoDate,
  zygotoDayNumber,
  zygotoPoolIndexForDate,
  type ZygotoPuzzle,
} from '../../shared/zygoto';
import {
  zygotoDailyLevels,
  zygotoParForLevel,
} from '../content/zygotoLevels';

export type ResolvedZygoto = {
  mode: 'daily' | 'archive';
  date: string;
  puzzle: ZygotoPuzzle;
  postId: string | null;
  postUrl: string | null;
};

export const zygotoPuzzleForDate = (date: string): ZygotoPuzzle | null => {
  const poolIndex = zygotoPoolIndexForDate(date);
  const level = poolIndex === null ? null : zygotoDailyLevels[poolIndex];
  const dayNumber = zygotoDayNumber(date);
  if (!level || dayNumber === null) return null;
  return {
    id: `${level.id}:${date}`,
    date,
    dayNumber,
    levelIndex: level.index,
    title: level.name,
    difficulty: level.difficulty,
    par: zygotoParForLevel(level.index),
    board: level.board,
    fallThrough: level.fallThrough,
    changeGravity: level.changeGravity,
    options: { ...level.options },
  };
};

export const resolveZygoto = (
  now: Date,
  requestedDate: string | null
): ResolvedZygoto | null => {
  const date = requestedDate ?? todayKey(now);
  if (!isReleasedZygotoDate(date, now)) return null;
  const puzzle = zygotoPuzzleForDate(date);
  if (!puzzle) return null;
  const postId = context.postId ?? null;
  const postUrl = postId
    ? `https://www.reddit.com/r/${context.subredditName}/comments/${postId}`
    : null;
  return {
    mode: date === todayKey(now) ? 'daily' : 'archive',
    date,
    puzzle,
    postId,
    postUrl,
  };
};
