import { context, reddit, redis } from '@devvit/web/server';
import { T3 } from '@devvit/shared-types/tid.js';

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

const POST_KEY = 'launch:post:v4';
const LEGACY_POST_KEYS = ['launch:post:v3', 'launch:post:v2'];
const EPOCH_KEY = 'launch:epoch';
const LOCK_KEY = 'launch:post:v4:lock';
const LOCK_SECONDS = 10 * 60;
const DAY_MS = 24 * 60 * 60 * 1000;

const POST_TITLE_PREFIX = 'Zygoto - You have already played this game - Day #';

const readLaunch = async () => redis.hGetAll(POST_KEY);

/** The id of the current daily post, if it exists. */
export const getLaunchPostId = async (): Promise<string | null> => {
  const record = await readLaunch();
  return record.postId ?? null;
};

const titleForDay = (day: number) => `${POST_TITLE_PREFIX}${day}`;

/**
 * Day counter for the demo post title. The first launch is Day #1 and every
 * UTC day after it increments once.
 */
const dayNumber = async (): Promise<number> => {
  const stored = await redis.get(EPOCH_KEY);
  const epoch = stored ? Number(stored) : Date.now();
  if (!stored || !Number.isFinite(epoch)) {
    await redis.set(EPOCH_KEY, String(Date.now()));
    return 1;
  }
  return Math.floor((Date.now() - epoch) / DAY_MS) + 1;
};

const deletePost = async (postId: string | undefined): Promise<boolean> => {
  if (!postId) return true;
  try {
    const post = await reddit.getPostById(T3(postId));
    await post.delete();
    return true;
  } catch (error) {
    console.error(`launch post deletion failed for ${postId}`, error);
    return false;
  }
};

/** Removes every earlier launch post so only the current day's post remains. */
const deleteEarlierPosts = async (
  currentPostId: string,
  record: Record<string, string>
): Promise<boolean> => {
  const previousIds = new Set<string>();
  if (record.postId && record.postId !== currentPostId) previousIds.add(record.postId);
  if (record.legacyPostId && record.legacyPostId !== currentPostId) {
    previousIds.add(record.legacyPostId);
  }

  for (const key of LEGACY_POST_KEYS) {
    const legacy = await redis.hGetAll(key);
    if (legacy.postId && legacy.postId !== currentPostId) previousIds.add(legacy.postId);
    if (legacy.legacyPostId && legacy.legacyPostId !== currentPostId) {
      previousIds.add(legacy.legacyPostId);
    }
  }

  let allDeleted = true;
  for (const id of previousIds) {
    const deleted = await deletePost(id);
    allDeleted = allDeleted && deleted;
  }
  return allDeleted;
};

const fallbackText = (day: number): string =>
  [
    `**Zygoto - Day #${day}**`,
    '',
    'A daily puzzle: eat every protein with your sperm, then guide every sperm into the ovum.',
    '',
    'Tap **Play** on the post to start. A new puzzle unlocks every day, and every earlier day stays in the archive.',
    '',
    'Use the arrow keys, WASD, or drag to move. Yellow acid is lethal. Undo, redo and restart are always available.',
  ].join('\n');

/**
 * Creates the single launch post for Zygoto. Retry-safe: the record is
 * reserved before Reddit is called and a short lock prevents duplicates.
 * When the stored post is missing, stale, or from an earlier day, a new post
 * is created first and the previous post is removed afterwards.
 */
export const ensureLaunchPost = async (): Promise<EnsureResult> => {
  const record = await readLaunch();
  const day = await dayNumber();
  const desiredTitle = titleForDay(day);

  if (
    record.status === 'ready' &&
    record.postId &&
    record.title === desiredTitle
  ) {
    return {
      status: 'ready',
      postId: record.postId,
      message: 'The Zygoto post is ready.',
    };
  }

  const updatedAt = Number(record.updatedAt ?? 0);
  if (
    record.status === 'creating' &&
    Date.now() - updatedAt < LOCK_SECONDS * 1000
  ) {
    return {
      status: 'pending',
      postId: null,
      message: 'A launch post is being created right now. Try again shortly.',
    };
  }

  const token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const acquired = await redis.set(LOCK_KEY, token, {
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
    const recheck = await readLaunch();
    if (
      recheck.status === 'ready' &&
      recheck.postId &&
      recheck.title === desiredTitle
    ) {
      return {
        status: 'ready',
        postId: recheck.postId,
        message: 'The Zygoto post is ready.',
      };
    }

    await redis.hSet(POST_KEY, {
      status: 'creating',
      token,
      previousPostId: recheck.postId ?? '',
      updatedAt: String(Date.now()),
    });

    const post = await reddit.submitCustomPost({
      subredditName: context.subredditName,
      title: desiredTitle,
      styles: {
        backgroundColor: '#72233dff',
        backgroundColorDark: '#72233dff',
      },
      postData: {
        game: 'zygoto',
        version: 4,
        day,
        levels: 52,
      },
      textFallback: {
        text: fallbackText(day),
      },
    });

    await redis.hSet(POST_KEY, {
      status: 'ready',
      postId: post.id,
      title: desiredTitle,
      day: String(day),
      updatedAt: String(Date.now()),
    });
    await redis.hSet(`post:${post.id}`, { game: 'zygoto' });

    const savedRecord = await readLaunch();
    const removedEarlier = await deleteEarlierPosts(post.id, savedRecord);
    if (!removedEarlier) {
      await redis.hSet(POST_KEY, { legacyPostDeletedAt: '' });
    }

    return {
      status: 'created',
      postId: post.id,
      message: removedEarlier
        ? `Created "${desiredTitle}" (${post.id}) and removed the earlier post.`
        : `Created "${desiredTitle}" (${post.id}); an earlier post still needs removal.`,
    };
  } catch (error) {
    console.error('launch post creation failed', error);
    await redis.hSet(POST_KEY, {
      status: 'review',
      updatedAt: String(Date.now()),
      error: error instanceof Error ? error.message : 'unknown error',
    });
    return {
      status: 'review',
      postId: null,
      message:
        'Post creation failed or its result was lost. Check the subreddit before retrying.',
    };
  } finally {
    await redis.del(LOCK_KEY);
  }
};
