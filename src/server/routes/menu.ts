import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { ensureLaunchPost } from '../core/post';

export const menu = new Hono();

const postUrl = (postId: string): string =>
  `https://www.reddit.com/r/${context.subredditName}/comments/${postId}`;

const toast = (text: string): UiResponse => ({ showToast: text });

menu.post('/ensure-launch', async (c) => {
  try {
    const result = await ensureLaunchPost();
    if (result.postId) {
      return c.json<UiResponse>({ navigateTo: postUrl(result.postId) }, 200);
    }
    return c.json<UiResponse>(toast(result.message), 200);
  } catch (error) {
    console.error('ensure-launch failed', error);
    return c.json<UiResponse>(
      toast('Could not check the launch post. Try again shortly.'),
      200
    );
  }
});

menu.post('/launch-status', async (c) => {
  try {
    const result = await ensureLaunchPost();
    return c.json<UiResponse>(
      toast(`${result.status}: ${result.message}`),
      200
    );
  } catch (error) {
    console.error('launch-status failed', error);
    return c.json<UiResponse>(toast('Status check failed.'), 200);
  }
});
