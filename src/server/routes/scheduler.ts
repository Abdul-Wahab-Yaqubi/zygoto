import { Hono } from 'hono';
import { todayKey } from '../../shared/daily';
import { ensureDailyPost } from '../core/post';

export const scheduler = new Hono();

/**
 * Periodic maintenance: evaluate the server UTC date ourselves instead of
 * trusting a cron timezone. Idempotent, so repeated delivery is harmless.
 */
scheduler.post('/daily', async (c) => {
  const date = todayKey();
  const result = await ensureDailyPost(date);
  console.log(`scheduler daily ${date}: ${result.status}`);
  return c.json({
    status: 'success',
    date,
    result: result.status,
    message: result.message,
  });
});
