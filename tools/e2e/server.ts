/**
 * Local end-to-end harness: real Hono routes + real core modules, an
 * in-memory Redis shim, and the built client from dist/client.
 *
 *   npx vite build --config tools/e2e/vite.config.ts
 *   node tools/e2e/dist/server.js
 *
 * Env: PORT, ZF_NOW (ISO clock override), ZF_POST_DATE, ZF_PREVIEW.
 */
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { context, redis, resetStore } from './devvit-shim';
import { boardForDate } from '../../src/server/core/daily';
import { todayKey } from '../../src/shared/daily';
import { CONTENT_VERSION, RULES_VERSION } from '../../src/shared/puzzle';
import { api } from '../../src/server/routes/api';
import { menu } from '../../src/server/routes/menu';
import { scheduler } from '../../src/server/routes/scheduler';
import { triggers } from '../../src/server/routes/triggers';

const fakeNow = process.env.ZF_NOW;
if (fakeNow) {
  const RealDate = Date;
  const offset = RealDate.parse(fakeNow) - RealDate.now();
  class ShiftedDate extends RealDate {
    constructor(...args: ConstructorParameters<typeof Date>) {
      if (args.length === 0) {
        super(RealDate.now() + offset);
      } else {
        super(...args);
      }
    }

    static override now(): number {
      return RealDate.now() + offset;
    }
  }
  globalThis.Date = ShiftedDate;
}

const app = new Hono();
const internal = new Hono();
let forcedUser: string | null = null;

app.use('*', async (c, next) => {
  const url = new URL(c.req.url);
  const user = url.searchParams.get('user') ?? forcedUser ?? 't2_e2e';
  const username = url.searchParams.get('username') ?? 'e2e_player';
  const postId = url.searchParams.get('post') ?? 't3_e2e';
  const postDate =
    url.searchParams.get('postDate') ??
    process.env.ZF_POST_DATE ??
    todayKey();

  context.userId = user === 'guest' ? undefined : user;
  context.username = user === 'guest' ? undefined : username;
  context.postId = postId;
  const preview = url.searchParams.get('preview') === '1' || process.env.ZF_PREVIEW === '1';
  const board = boardForDate(postDate);
  context.postData =
    preview || !board
      ? undefined
      : {
          date: postDate,
          puzzleId: board.id,
          rulesVersion: RULES_VERSION,
          contentVersion: CONTENT_VERSION,
        };

  const started = Date.now();
  await next();
  console.log(
    `[http] ${c.req.method} ${c.req.path} -> ${c.res.status} (${Date.now() - started}ms)`
  );
});

app.route('/api', api);
internal.route('/menu', menu);
internal.route('/scheduler', scheduler);
internal.route('/triggers', triggers);
app.route('/internal', internal);
app.post('/harness/reset', (c) => {
  resetStore();
  forcedUser = null;
  return c.json({ status: 'reset' });
});

// Test-only: switch the acting identity without reloading the page.
// Test-only: write a saved route the way the previous board version stored it.
// Init must ignore it once the day's content revision moves on.
app.post('/harness/seed-legacy', async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const record =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const date = typeof record.date === 'string' ? record.date : todayKey();
  const user = typeof record.user === 'string' ? record.user : 't2_e2e';
  const moves = Array.isArray(record.moves) ? record.moves : [];
  await redis.hSet(`progress:${date}:${user}`, {
    moves: JSON.stringify(moves),
    revision: '9',
    best: '8',
    completed: '1',
  });
  await redis.hSet(`community:${date}`, { finishers: '1', 'b:8': '1' });
  return c.json({ status: 'seeded', date, user });
});

// Test-only: a daily post record from an older content build, so the
// post-update comment path can be exercised without Reddit.
app.post('/harness/seed-post', async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const record =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const date = typeof record.date === 'string' ? record.date : todayKey();
  await redis.hSet(`daily:${date}`, {
    status: 'ready',
    postId: 't3_stub_seed',
    updatedAt: String(Date.now()),
    contentStamp: 'v1.old',
  });
  return c.json({ status: 'seeded', date });
});

app.get('/harness/daily', async (c) => {
  const date = c.req.query('date') ?? todayKey();
  return c.json(await redis.hGetAll(`daily:${date}`));
});

app.post('/harness/identity', async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const user =
    typeof body === 'object' && body !== null && 'user' in body
      ? body.user
      : null;
  forcedUser = typeof user === 'string' ? user : null;
  return c.json({ user: forcedUser ?? 'default' });
});

app.get('/', (c) => c.redirect('/splash.html'));
app.use('/*', serveStatic({ root: './dist/client' }));

app.onError((error, c) => {
  console.error('[harness] unhandled error', error);
  return c.json({ status: 'error', code: 'unavailable', message: 'harness error' }, 500);
});

const port = Number(process.env.ZF_PORT ?? 4174);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`[harness] listening on http://127.0.0.1:${info.port}`);
});
