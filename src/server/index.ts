import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { menu } from './routes/menu';
import { scheduler } from './routes/scheduler';
import { triggers } from './routes/triggers';
import { zygoto } from './routes/zygoto';

const app = new Hono();
const internal = new Hono();

internal.route('/menu', menu);
internal.route('/scheduler', scheduler);
internal.route('/triggers', triggers);

app.route('/internal', internal);
app.route('/api/zygoto', zygoto);

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
