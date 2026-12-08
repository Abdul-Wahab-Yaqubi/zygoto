import { Hono, type Context } from 'hono';
import { context, reddit } from '@devvit/web/server';
import {
  isReleasedZygotoDate,
  parseZygotoMoves,
  zygotoDateForIndex,
  zygotoDayIndex,
  zygotoDayNumber,
  zygotoResetAt,
  type ZygotoApiError,
  type ZygotoArchiveEntry,
  type ZygotoArchiveResponse,
  type ZygotoCompleteResponse,
  type ZygotoConflictResponse,
  type ZygotoInitResponse,
  type ZygotoLeaderboardResponse,
  type ZygotoMove,
  type ZygotoProgressResponse,
  type ZygotoShareResponse,
  type ZygotoStartResponse,
  type ZygotoTutorialResponse,
  type ZygotoVisitResponse,
} from '../../shared/zygoto';
import { addDays, isDateKey, todayKey } from '../../shared/daily';
import { zygotoTutorialLevels } from '../content/zygotoLevels';
import { resolveZygoto, zygotoPuzzleForDate } from '../core/zygotoDaily';
import {
  allowZygotoWrite,
  completeZygoto,
  loadZygotoArchiveIndex,
  loadZygotoProgress,
  loadZygotoStreak,
  readZygotoCommunity,
  readZygotoLeaderboard,
  recordZygotoVisit,
  saveZygotoProgress,
  shareZygotoResult,
  startZygotoAttempt,
} from '../core/zygotoProgress';

export const zygoto = new Hono();

type StatusCode = 400 | 401 | 403 | 409 | 429 | 500;

const fail = (
  c: Context,
  status: StatusCode,
  code: ZygotoApiError['code'],
  message: string
): Response => c.json({ status: 'error', code, message } satisfies ZygotoApiError, status);

const dateBody = (value: unknown): string | null => {
  if (typeof value !== 'object' || value === null || !('date' in value)) return null;
  return typeof value.date === 'string' && isDateKey(value.date) ? value.date : null;
};

const movesBody = (
  value: unknown
): { date: string; moves: ZygotoMove[]; revision: number; elapsedMs?: number } | null => {
  if (typeof value !== 'object' || value === null) return null;
  if (!('date' in value) || typeof value.date !== 'string' || !isDateKey(value.date)) return null;
  if (!('moves' in value)) return null;
  const moves = parseZygotoMoves(value.moves);
  if (!moves) return null;
  const revision = 'revision' in value && typeof value.revision === 'number'
    ? Math.max(0, Math.floor(value.revision))
    : 0;
  const elapsedMs = 'elapsedMs' in value && typeof value.elapsedMs === 'number'
    && Number.isFinite(value.elapsedMs) && value.elapsedMs >= 0
    ? Math.min(Math.floor(value.elapsedMs), 604_800_000)
    : undefined;
  return { date: value.date, moves, revision, elapsedMs };
};

zygoto.get('/tutorial', (c) => {
  const response: ZygotoTutorialResponse = {
    type: 'tutorial',
    levels: zygotoTutorialLevels.map((level) => ({
      index: level.index,
      title: level.name,
      board: level.board,
      fallThrough: level.fallThrough,
      changeGravity: level.changeGravity,
      options: { ...level.options },
    })),
  };
  return c.json(response);
});

zygoto.get('/init', async (c) => {
  const requested = c.req.query('date') ?? null;
  if (requested !== null && !isDateKey(requested)) {
    return fail(c, 400, 'invalid', 'date must be YYYY-MM-DD');
  }
  const now = new Date();
  const resolved = resolveZygoto(now, requested);
  const userId = context.userId ?? null;
  if (!resolved) {
    const response: ZygotoInitResponse = {
      type: 'init',
      status: 'unavailable',
      mode: requested && requested !== todayKey(now) ? 'archive' : 'daily',
      date: null,
      dayNumber: null,
      puzzle: null,
      serverTime: now.toISOString(),
      resetAt: zygotoResetAt(now),
      signedIn: userId !== null,
      saveable: false,
      progress: null,
      community: null,
      streak: 0,
      bestStreak: 0,
      postId: context.postId ?? null,
      postUrl: null,
      canShare: false,
    };
    return c.json(response);
  }

  try {
    const [progress, community, streak] = await Promise.all([
      userId
        ? loadZygotoProgress(resolved.date, userId, resolved.puzzle.par)
        : Promise.resolve(null),
      resolved.mode === 'daily'
        ? readZygotoCommunity(resolved.date, userId, resolved.puzzle.par)
        : Promise.resolve(null),
      userId ? loadZygotoStreak(userId) : Promise.resolve({ streak: 0, bestStreak: 0 }),
    ]);
    const response: ZygotoInitResponse = {
      type: 'init',
      status: 'ready',
      mode: resolved.mode,
      date: resolved.date,
      dayNumber: resolved.puzzle.dayNumber,
      puzzle: resolved.puzzle,
      serverTime: now.toISOString(),
      resetAt: zygotoResetAt(now),
      signedIn: userId !== null,
      saveable: userId !== null,
      progress: progress && (progress.revision > 0 || progress.completed) ? progress : null,
      community,
      ...streak,
      postId: resolved.postId,
      postUrl: resolved.postUrl,
      canShare: userId !== null && resolved.mode === 'daily' && resolved.postId !== null
        && progress?.completed === true,
    };
    return c.json(response);
  } catch (error) {
    console.error('Zygoto init failed', error);
    return fail(c, 500, 'unavailable', 'Could not load today’s Zygoto.');
  }
});

zygoto.post('/visit', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to keep a streak.');
  const raw: unknown = await c.req.json().catch(() => null);
  const date = dateBody(raw);
  if (!date) return fail(c, 400, 'invalid', 'Invalid date.');
  if (date !== todayKey()) return fail(c, 403, 'not-eligible', 'Only today’s visit counts.');
  if (!isReleasedZygotoDate(date)) return fail(c, 403, 'not-eligible', 'This puzzle is unavailable.');
  if (!(await allowZygotoWrite(date, userId))) {
    return fail(c, 429, 'rate-limited', 'Too many requests just now.');
  }
  try {
    const response: ZygotoVisitResponse = {
      type: 'visit',
      ...await recordZygotoVisit(date, userId),
    };
    return c.json(response);
  } catch (error) {
    console.error('Zygoto visit failed', error);
    return fail(c, 500, 'unavailable', 'Could not update your streak.');
  }
});

zygoto.post('/start', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to save a result.');
  const raw: unknown = await c.req.json().catch(() => null);
  const date = dateBody(raw);
  if (!date) return fail(c, 400, 'invalid', 'Invalid date.');
  const elapsedMs = typeof raw === 'object' && raw !== null && 'elapsedMs' in raw
    && typeof raw.elapsedMs === 'number' && Number.isFinite(raw.elapsedMs) && raw.elapsedMs >= 0
    ? Math.min(Math.floor(raw.elapsedMs), 604_800_000)
    : 0;
  if (!isReleasedZygotoDate(date)) return fail(c, 403, 'not-eligible', 'This puzzle is unavailable.');
  if (!(await allowZygotoWrite(date, userId))) {
    return fail(c, 429, 'rate-limited', 'Too many requests just now.');
  }
  try {
    const response: ZygotoStartResponse = {
      type: 'start',
      ...await startZygotoAttempt(date, userId, date === todayKey(), elapsedMs),
    };
    return c.json(response);
  } catch (error) {
    console.error('Zygoto start failed', error);
    return fail(c, 500, 'unavailable', 'Could not start the timer.');
  }
});

zygoto.post('/progress', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to save progress.');
  const raw: unknown = await c.req.json().catch(() => null);
  const body = movesBody(raw);
  if (!body) return fail(c, 400, 'invalid', 'Invalid progress payload.');
  const resolved = resolveZygoto(new Date(), body.date);
  if (!resolved) return fail(c, 403, 'not-eligible', 'This puzzle is unavailable.');
  try {
    const outcome = await saveZygotoProgress(
      resolved.puzzle,
      userId,
      body.moves,
      body.revision,
      body.elapsedMs
    );
    if (outcome.kind === 'saved') {
      const response: ZygotoProgressResponse = {
        type: 'progress',
        revision: outcome.revision,
        savedAt: new Date().toISOString(),
      };
      return c.json(response);
    }
    if (outcome.kind === 'conflict') {
      return c.json({
        status: 'conflict',
        saved: outcome.saved,
      } satisfies ZygotoConflictResponse, 409);
    }
    if (outcome.kind === 'invalid') return fail(c, 400, 'invalid', outcome.reason);
    return fail(c, 429, 'rate-limited', 'Too many saves just now.');
  } catch (error) {
    console.error('Zygoto progress failed', error);
    return fail(c, 500, 'unavailable', 'Could not save progress.');
  }
});

zygoto.post('/complete', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to record a result.');
  const raw: unknown = await c.req.json().catch(() => null);
  const body = movesBody(raw);
  if (!body) return fail(c, 400, 'invalid', 'Invalid completion payload.');
  const resolved = resolveZygoto(new Date(), body.date);
  if (!resolved) return fail(c, 403, 'not-eligible', 'This puzzle is unavailable.');
  try {
    const username = await reddit.getCurrentUsername().catch(() => undefined);
    const outcome = await completeZygoto(
      resolved.puzzle,
      userId,
      body.moves,
      username ?? 'Redditor',
      resolved.mode === 'daily',
      body.elapsedMs
    );
    if (outcome.kind === 'verified') {
      const response: ZygotoCompleteResponse = {
        type: 'complete',
        verified: true,
        scored: outcome.scored,
        moves: outcome.moves,
        par: resolved.puzzle.par,
        best: outcome.best,
        elapsedMs: outcome.elapsedMs,
        grade: outcome.grade,
        streak: outcome.streak,
        bestStreak: outcome.bestStreak,
        progress: outcome.progress,
        community: outcome.community,
        canShare: resolved.mode === 'daily' && resolved.postId !== null,
      };
      return c.json(response);
    }
    if (outcome.kind === 'invalid') return fail(c, 400, 'invalid', outcome.reason);
    return fail(c, 429, 'rate-limited', 'Could not record the result just now.');
  } catch (error) {
    console.error('Zygoto completion failed', error);
    return fail(c, 500, 'unavailable', 'Could not record your result.');
  }
});

zygoto.get('/leaderboard', async (c) => {
  const date = c.req.query('date') ?? todayKey();
  if (!isDateKey(date) || !isReleasedZygotoDate(date)) {
    return fail(c, 403, 'not-eligible', 'No leaderboard for this date.');
  }
  const puzzle = zygotoPuzzleForDate(date);
  if (!puzzle) return fail(c, 403, 'not-eligible', 'No leaderboard for this date.');
  try {
    const response: ZygotoLeaderboardResponse = await readZygotoLeaderboard(
      date,
      context.userId ?? null,
      puzzle.par
    );
    return c.json(response);
  } catch (error) {
    console.error('Zygoto leaderboard failed', error);
    return fail(c, 500, 'unavailable', 'Could not load the leaderboard.');
  }
});

zygoto.get('/archive', async (c) => {
  const before = c.req.query('before');
  if (before !== undefined && !isDateKey(before)) {
    return fail(c, 400, 'invalid', 'Invalid archive cursor.');
  }
  const today = todayKey();
  const end = before ?? addDays(today, -1);
  const endIndex = zygotoDayIndex(end);
  if (endIndex === null || end >= today) return fail(c, 400, 'invalid', 'Invalid archive cursor.');
  const userId = context.userId ?? null;
  try {
    const index = userId ? await loadZygotoArchiveIndex(userId) : {};
    const entries: ZygotoArchiveEntry[] = [];
    for (let dayIndex = endIndex; dayIndex >= 0 && entries.length < 60; dayIndex -= 1) {
      const date = zygotoDateForIndex(dayIndex);
      const puzzle = zygotoPuzzleForDate(date);
      if (!puzzle) continue;
      const storedBest = Number(index[`best:${date}`]);
      entries.push({
        date,
        dayNumber: zygotoDayNumber(date) ?? dayIndex + 1,
        title: puzzle.title,
        difficulty: puzzle.difficulty,
        completed: index[`done:${date}`] === '1',
        best: Number.isInteger(storedBest) && storedBest > 0 ? storedBest : null,
      });
    }
    const response: ZygotoArchiveResponse = { type: 'archive', entries };
    return c.json(response);
  } catch (error) {
    console.error('Zygoto archive failed', error);
    return fail(c, 500, 'unavailable', 'Could not load the archive.');
  }
});

zygoto.post('/share', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to share a result.');
  const raw: unknown = await c.req.json().catch(() => null);
  const date = dateBody(raw);
  if (!date) return fail(c, 400, 'invalid', 'Invalid date.');
  const resolved = resolveZygoto(new Date(), date);
  if (!resolved || resolved.mode !== 'daily' || !resolved.postId) {
    return fail(c, 403, 'not-eligible', 'This result cannot be shared here.');
  }
  try {
    const result = await shareZygotoResult(resolved.puzzle, userId, resolved.postId);
    if (!result.shared) {
      return fail(c, 429, 'rate-limited', 'Could not post your result just now.');
    }
    const response: ZygotoShareResponse = { type: 'share', ...result };
    return c.json(response);
  } catch (error) {
    console.error('Zygoto share failed', error);
    return fail(c, 500, 'unavailable', 'Could not share your result.');
  }
});
