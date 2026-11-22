import { context, reddit, redis } from '@devvit/web/server';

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

const POST_KEY = 'launch:post:v2';
const LOCK_KEY = 'launch:post:v2:lock';
const LOCK_SECONDS = 10 * 60;

const readLaunch = async () => redis.hGetAll(POST_KEY);

/**
 * Creates the single launch post for Zygot Drift. Retry-safe: the record is
 * reserved before Reddit is called and a short lock prevents duplicates.
 */
export const ensureLaunchPost = async (): Promise<EnsureResult> => {
  const record = await readLaunch();
  if (record.status === 'ready' && record.postId) {
    return {
      status: 'ready',
      postId: record.postId,
      message: 'The Zygot Drift post already exists.',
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
    if (recheck.status === 'ready' && recheck.postId) {
      return {
        status: 'ready',
        postId: recheck.postId,
        message: 'The Zygot Drift post already exists.',
      };
    }

    await redis.hSet(POST_KEY, {
      status: 'creating',
      token,
      updatedAt: String(Date.now()),
    });

    const post = await reddit.submitCustomPost({
      subredditName: context.subredditName,
      title: 'Zygot Drift — the current pulls you down',
      styles: {
        backgroundColor: '#041d2bff',
        backgroundColorDark: '#041d2bff',
      },
      postData: {
        game: 'zygot-drift',
        version: 1,
        chambers: 3,
      },
      textFallback: {
        text: [
          '**Zygot Drift** — a tiny cell. A hungry current. Three chambers.',
          '',
          'Eat every protein to wake the egg. Each one makes you longer. The current pulls you down, so every length you gain is also a bridge you have to carry.',
          '',
          'Open this post on Reddit to play.',
        ].join('\n'),
      },
    });

    await redis.hSet(POST_KEY, {
      status: 'ready',
      postId: post.id,
      updatedAt: String(Date.now()),
    });
    await redis.hSet(`post:${post.id}`, { game: 'zygot-drift' });

    return {
      status: 'created',
      postId: post.id,
      message: `Created the Zygot Drift launch post (${post.id}).`,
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
