import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { todayKey } from '../../shared/daily';
import { ensureDailyPost } from '../core/post';

export const menu = new Hono();

const postUrl = (postId: string): string =>
  `https://www.reddit.com/r/${context.subredditName}/comments/${postId}`;

const toast = (text: string): UiResponse => ({ showToast: text });

menu.post('/ensure-daily', async (c) => {
  try {
    const result = await ensureDailyPost(todayKey());
    if (result.postId) {
      return c.json<UiResponse>({ navigateTo: postUrl(result.postId) }, 200);
    }
    return c.json<UiResponse>(toast(result.message), 200);
  } catch (error) {
    console.error('ensure-daily failed', error);
    return c.json<UiResponse>(
      toast('Could not check today’s post. Try again shortly.'),
      200
    );
  }
});

menu.post('/daily-status', async (c) => {
  const date = todayKey();
  try {
    const result = await ensureDailyPost(date);
    return c.json<UiResponse>(
      toast(`${date}: ${result.status}. ${result.message}`),
      200
    );
  } catch (error) {
    console.error('daily-status failed', error);
    return c.json<UiResponse>(toast('Status check failed.'), 200);
  }
});
