import { context, reddit, redis } from '@devvit/web/server';
import { CONTENT_VERSION, RULES_VERSION } from '../../shared/puzzle';
import { dayNumber, formatDateLabel, todayKey } from '../../shared/daily';
import { boardForDate } from './daily';

export type EnsureStatus =
  | 'ready'
  | 'created'
  | 'pending'
  | 'review'
  | 'unavailable';

export type EnsureResult = {
  status: EnsureStatus;
  postId: string | null;
  message: string;
};

const LOCK_SECONDS = 10 * 60;
const DAILY_TTL_SECONDS = 90 * 24 * 60 * 60;

const dailyKey = (date: string) => `daily:${date}`;
const lockKey = (date: string) => `daily:${date}:lock`;

const readDaily = async (date: string) =>
  redis.hGetAll(dailyKey(date));

/**
 * Retry-safe daily post orchestration.
 *
 * The date record is reserved before Reddit is called. If creation fails after
 * the post may already exist, the day is marked `review` instead of posting
 * again: a duplicate daily post is worse than a moderator-visible recovery.
 */
export const ensureDailyPost = async (
  date: string = todayKey()
): Promise<EnsureResult> => {
  const record = await readDaily(date);
  const status = record.status;

  if (status === 'ready' && record.postId) {
    return {
      status: 'ready',
      postId: record.postId,
      message: 'Today’s post already exists.',
    };
  }
  if (status === 'suppressed') {
    return {
      status: 'unavailable',
      postId: null,
      message: 'This day’s post was deliberately removed; it will not be recreated.',
    };
  }
  const updatedAt = Number(record.updatedAt ?? 0);
  if (status === 'creating' && Date.now() - updatedAt < LOCK_SECONDS * 1000) {
    return {
      status: 'pending',
      postId: null,
      message: 'A post is being created right now. Try again in a minute.',
    };
  }
  if (status === 'creating' || status === 'review') {
    await redis.hSet(dailyKey(date), {
      status: 'review',
      updatedAt: String(Date.now()),
    });
    return {
      status: 'review',
      postId: null,
      message:
        'An earlier creation did not return a result. Check the subreddit for today’s post before retrying; this day is flagged for review.',
    };
  }

  const board = boardForDate(date);
  if (!board) {
    return {
      status: 'unavailable',
      postId: null,
      message: 'No approved chamber is assigned to this date.',
    };
  }

  const token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const acquired = await redis.set(lockKey(date), token, {
    nx: true,
    expiration: new Date(Date.now() + LOCK_SECONDS * 1000),
  });
  if (!acquired) {
    return {
      status: 'pending',
      postId: null,
      message: 'Another creation is in progress.',
    };
  }

  try {
    const recheck = await readDaily(date);
    if (recheck.status === 'ready' && recheck.postId) {
      return {
        status: 'ready',
        postId: recheck.postId,
        message: 'Today’s post already exists.',
      };
    }

    await redis.hSet(dailyKey(date), {
      status: 'creating',
      token,
      updatedAt: String(Date.now()),
      puzzleId: board.id,
    });

    const number = dayNumber(date);
    const label = formatDateLabel(date);
    const post = await reddit.submitCustomPost({
      subredditName: context.subredditName,
      title: `Zygot Former — Day ${number ?? '?'} — ${board.title}`,
      postData: {
        date,
        puzzleId: board.id,
        rulesVersion: RULES_VERSION,
        contentVersion: CONTENT_VERSION,
      },
      textFallback: {
        text: `Zygot Former · ${label}. Open this post on Reddit to play the daily chamber.`,
      },
    });

    await redis.hSet(dailyKey(date), {
      status: 'ready',
      postId: post.id,
      updatedAt: String(Date.now()),
    });
    await redis.expire(dailyKey(date), DAILY_TTL_SECONDS);
    await redis.hSet(`post:${post.id}`, { date, puzzleId: board.id });
    await redis.expire(`post:${post.id}`, DAILY_TTL_SECONDS);

    return {
      status: 'created',
      postId: post.id,
      message: `Created day ${number ?? '?'} (${label}).`,
    };
  } catch (error) {
    console.error(`daily post creation failed for ${date}`, error);
    await redis.hSet(dailyKey(date), {
      status: 'review',
      updatedAt: String(Date.now()),
      error: error instanceof Error ? error.message : 'unknown error',
    });
    return {
      status: 'review',
      postId: null,
      message:
        'Post creation failed or its result was lost. Check the subreddit before retrying; the day is flagged for review.',
    };
  } finally {
    await redis.del(lockKey(date));
  }
};
