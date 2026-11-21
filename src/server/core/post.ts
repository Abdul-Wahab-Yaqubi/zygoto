import { context, reddit, redis } from '@devvit/web/server';
import { CONTENT_VERSION, RULES_VERSION } from '../../shared/puzzle';
import { dayNumber, formatDateLabel, todayKey } from '../../shared/daily';
import { CONTENT_HASH } from '../content/puzzles';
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
const stampKey = (date: string) => `daily:${date}:stamp`;

const readDaily = async (date: string) =>
  redis.hGetAll(dailyKey(date));

/** Identifies the content build that the post should be talking about. */
const contentStamp = (): string => `v${CONTENT_VERSION}.${CONTENT_HASH}`;

/**
 * A post cannot have its title edited after submission, so a content update is
 * announced as a comment on the daily thread. This runs at most once per
 * content build and is safe to retry: the stamp is written only after Reddit
 * accepts the comment, and a short lock prevents duplicate comments.
 */
const announceContentUpdate = async (
  date: string,
  postId: string,
  record: Record<string, string>
): Promise<boolean> => {
  const stamp = contentStamp();
  if (record.contentStamp === stamp) return false;
  const board = boardForDate(date);
  if (!board) return false;

  const token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const acquired = await redis.set(stampKey(date), token, {
    nx: true,
    expiration: new Date(Date.now() + LOCK_SECONDS * 1000),
  });
  if (!acquired) return false;

  try {
    const text = [
      `**Chamber update — content ${stamp}**`,
      '',
      `Today’s board is **${board.title}** (${board.width}×${board.height}, ${
        board.membranes.length
      } membranes, ${board.difficulty}).`,
      '',
      '- The header shows **DAY n** and a week of streak cells that fill with a zygote when you finish.',
      '- Membranes are identified by colour — red, blue and purple — with no letter tags.',
      '- The egg is a round white ball, the sperm head is smaller, every body cell is smaller than the last, and the tail tip glows.',
      '- Fusion plays as a short animation before the result sheet opens; the sheet has a close button and can be reopened with **See result**.',
      '- Arrow keys and **WASD** now work without clicking the board first, alongside swipe and the on-screen pad.',
      '',
      'Routes and results saved against the earlier version of this day were cleared, so nobody carries a stale finish. Undo and restart stay free.',
    ].join('\n');
    await reddit.submitComment({
      id: postId as `t3_${string}`,
      text,
      runAs: 'APP',
    });
    await redis.hSet(dailyKey(date), { contentStamp: stamp });
    return true;
  } catch (error) {
    console.error(`content update comment failed for ${date}`, error);
    return false;
  } finally {
    await redis.del(stampKey(date));
  }
};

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
    const announced = await announceContentUpdate(date, record.postId, record);
    return {
      status: 'ready',
      postId: record.postId,
      message: announced
        ? `Today’s post exists and now carries a content ${contentStamp()} update note.`
        : 'Today’s post already exists.',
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
      contentStamp: contentStamp(),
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
