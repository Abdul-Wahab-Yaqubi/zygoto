import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { ensureLaunchPost } from '../core/post';

export const triggers = new Hono();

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
