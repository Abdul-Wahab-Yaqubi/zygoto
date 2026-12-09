import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { context, reddit } from '@devvit/web/server';
import { T3 } from '@devvit/shared-types/tid.js';
import { ensureLaunchPost, getLaunchPostId } from '../core/post';

export const triggers = new Hono();

type PostSubmitEvent = {
  post?: { id?: string };
  author?: { name?: string };
};

const normalizeId = (id: string): string =>
  id.startsWith('t3_') ? id.slice(3) : id;

const ensureLaunch = async (reason: string): Promise<TriggerResponse> => {
  const result = await ensureLaunchPost();
  console.log(`${reason}: ${result.status} ${result.postId ?? ''}`);
  return {
    status: 'success',
    message: `${reason} checked r/${context.subredditName}: ${result.message}`,
  };
};

triggers.post('/on-app-install', async (c) => {
  try {
    return c.json(await ensureLaunch('onAppInstall'), 200);
  } catch (error) {
    console.error('install trigger failed', error);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Install completed; launch post postponed.' },
      200
    );
  }
});

triggers.post('/on-app-upgrade', async (c) => {
  try {
    return c.json(await ensureLaunch('onAppUpgrade'), 200);
  } catch (error) {
    console.error('upgrade trigger failed', error);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Upgrade completed; launch post postponed.' },
      200
    );
  }
});

/**
 * Posts may only come from the daily post created by the app, the app account,
 * or a moderator. Anything else is removed. Comments stay open to everyone.
 */
triggers.post('/on-post-submit', async (c) => {
  try {
    const event = await c.req
      .json<PostSubmitEvent>()
      .catch(() => undefined);
    const rawId = event?.post?.id;
    if (!rawId) {
      return c.json<TriggerResponse>(
        { status: 'success', message: 'No post in the event.' },
        200
      );
    }

    const postId = normalizeId(rawId);
    const launchPostId = await getLaunchPostId();
    if (launchPostId && normalizeId(launchPostId) === postId) {
      return c.json<TriggerResponse>(
        { status: 'success', message: 'Daily post accepted.' },
        200
      );
    }

    const author = event?.author?.name;
    if (!author) {
      return c.json<TriggerResponse>(
        { status: 'success', message: 'Post has no author.' },
        200
      );
    }

    const appUser = await reddit
      .getCurrentUsername()
      .catch(() => undefined);
    if (appUser && appUser.toLowerCase() === author.toLowerCase()) {
      return c.json<TriggerResponse>(
        { status: 'success', message: 'App post accepted.' },
        200
      );
    }

    const moderators = await reddit
      .getModerators({ subredditName: context.subredditName, limit: 100 })
      .all();
    const isModerator = moderators.some(
      (user) => user.username.toLowerCase() === author.toLowerCase()
    );
    if (isModerator) {
      return c.json<TriggerResponse>(
        { status: 'success', message: `Moderator post by u/${author} accepted.` },
        200
      );
    }

    const post = await reddit.getPostById(T3(`t3_${postId}`));
    await post.remove();
    console.log(`onPostSubmit: removed post ${postId} by u/${author}`);
    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Removed the post by u/${author}. Only moderators may post here.`,
      },
      200
    );
  } catch (error) {
    console.error('post submit trigger failed', error);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Could not check the new post.' },
      200
    );
  }
});
