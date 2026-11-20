import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { todayKey } from '../../shared/daily';
import { ensureDailyPost } from '../core/post';

export const triggers = new Hono();

const ensureToday = async (reason: string): Promise<TriggerResponse> => {
  const date = todayKey();
  const result = await ensureDailyPost(date);
  console.log(`${reason}: ${date} -> ${result.status}`);
  return {
    status: 'success',
    message: `Install/upgrade check for ${context.subredditName} on ${date}: ${result.status}.`,
  };
};

triggers.post('/on-app-install', async (c) => {
  try {
    return c.json(await ensureToday('onAppInstall'), 200);
  } catch (error) {
    console.error('install trigger failed', error);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Install completed; daily post postponed.' },
      200
    );
  }
});

triggers.post('/on-app-upgrade', async (c) => {
  try {
    return c.json(await ensureToday('onAppUpgrade'), 200);
  } catch (error) {
    console.error('upgrade trigger failed', error);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Upgrade completed; daily post postponed.' },
      200
    );
  }
});
