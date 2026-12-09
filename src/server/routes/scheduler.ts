import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { ensureLaunchPost } from '../core/post';

export const scheduler = new Hono();

/**
 * Runs at 00:00 UTC from devvit.json. It builds the next day-numbered post
 * and deletes the earlier one. The same ensureLaunchPost path serves the
 * install trigger and the moderator menu item.
 */
scheduler.post('/daily-post', async (c) => {
  const event = await c.req.json<TaskRequest>().catch(() => undefined);
  try {
    const result = await ensureLaunchPost();
    console.log(
      `scheduler ${event?.name ?? 'daily-post'}: ${result.status} ${result.postId ?? ''}`
    );
    return c.json<TaskResponse & { status: string; postId: string | null }>(
      { status: result.status, postId: result.postId },
      200
    );
  } catch (error) {
    console.error('scheduler daily-post failed', error);
    return c.json<{ status: string; message: string }>(
      { status: 'error', message: 'Daily post creation failed.' },
      200
    );
  }
});
