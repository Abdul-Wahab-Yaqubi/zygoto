import { Hono, type Context } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type {
  ApiErrorCode,
  ApiErrorResponse,
  ArchiveEntry,
  CompleteResponse,
  DeleteResponse,
  InitResponse,
  CommunitySummary,
  LeaderboardResponse,
  ProgressResult,
} from '../../shared/api';
import {
  dayNumber,
  dateForIndex,
  isDateKey,
  isEligibleDate,
  nextResetAt,
  todayKey,
} from '../../shared/daily';
import {
  RULES_VERSION,
  contentRevision,
  type ContentPuzzle,
  type Direction,
} from '../../shared/puzzle';
import { boardForDate, resolveBoard, totalDays } from '../core/daily';
import {
  completeDaily,
  deletePlayerData,
  loadProgress,
  loadStreak,
  parseMoves,
  readCommunity,
  readLeaderboard,
  saveProgress,
  startDailyAttempt,
} from '../core/progress';
import type { ProgressState } from '../../shared/api';

export const api = new Hono();

type StatusCode = 400 | 401 | 403 | 409 | 429 | 500;

const fail = (
  c: Context,
  status: StatusCode,
  code: ApiErrorCode,
  message: string
): Response => c.json({ status: 'error', code, message } satisfies ApiErrorResponse, status);

api.get('/init', async (c) => {
  const now = new Date();
  const requested = c.req.query('date') ?? null;
  if (requested !== null && !isDateKey(requested)) {
    return fail(c, 400, 'invalid', 'date must be YYYY-MM-DD');
  }

  try {
    const resolved = await resolveBoard(now, requested);
    const userId = context.userId ?? null;

    if (!resolved) {
      const body: InitResponse = {
        type: 'init',
        status: 'unavailable',
        mode: 'preview',
        date: null,
        dayNumber: null,
        totalDays,
        puzzle: null,
        serverTime: now.toISOString(),
        resetAt: nextResetAt(now).toISOString(),
        signedIn: userId !== null,
        saveable: false,
        progress: null,
        community: null,
        streak: 0,
        postUrl: null,
        postId: null,
      };
      return c.json(body);
    }

    const signedIn = userId !== null;
    const eligible = resolved.mode !== 'preview' && isEligibleDate(resolved.date, now);
    const saveable = eligible && signedIn;
    const storageRevision = contentRevision(resolved.puzzle);

    // A revised board reads a fresh namespace, so earlier progress and any
    // completed result from the previous version of this day cannot reappear.
    const [progress, community, streak] = await Promise.all([
      userId && resolved.mode !== 'preview'
        ? loadProgress(resolved.date, userId, storageRevision).then((state) =>
            state.revision > 0 || state.completed || state.moves.length > 0
              ? state
              : null
          )
        : Promise.resolve<ProgressState | null>(null),
      resolved.mode === 'preview'
        ? Promise.resolve<CommunitySummary | null>(null)
        : readCommunity(resolved.date, userId, storageRevision),
      userId ? loadStreak(userId) : Promise.resolve(0),
    ]);

    const body: InitResponse = {
      type: 'init',
      status: 'ready',
      mode: resolved.mode,
      date: resolved.date,
      dayNumber: dayNumber(resolved.date),
      totalDays,
      puzzle: resolved.puzzle,
      serverTime: now.toISOString(),
      resetAt: nextResetAt(now).toISOString(),
      signedIn,
      saveable,
      progress,
      community,
      streak,
      postUrl: resolved.postUrl,
      postId: resolved.postId,
    };
    return c.json(body);
  } catch (error) {
    console.error('init failed', error);
    return fail(c, 500, 'unavailable', 'Could not load the chamber.');
  }
});

type ParsedBody = {
  date: string;
  moves: Direction[];
  revision: number;
};

const readBody = (value: unknown): ParsedBody | null => {
  if (typeof value !== 'object' || value === null) return null;
  if (!('date' in value) || typeof value.date !== 'string') return null;
  if (!('moves' in value)) return null;
  const moves = parseMoves(value.moves);
  if (!moves) return null;
  if (!('revision' in value) || typeof value.revision !== 'number') {
    return { date: value.date, moves, revision: 0 };
  }
  return { date: value.date, moves, revision: value.revision };
};

const completeBody = (value: unknown): { date: string; moves: Direction[] } | null => {
  if (typeof value !== 'object' || value === null) return null;
  if (!('date' in value) || typeof value.date !== 'string') return null;
  if (!('moves' in value)) return null;
  const moves = parseMoves(value.moves);
  if (!moves) return null;
  return { date: value.date, moves };
};

const boardForScoring = async (
  date: string
): Promise<ContentPuzzle | null> => {
  const now = new Date();
  if (!isEligibleDate(date, now)) return null;
  const board = boardForDate(date);
  if (!board) return null;
  if (board.rulesVersion !== RULES_VERSION) return null;
  return board;
};

api.post('/progress', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to save progress.');

  const raw: unknown = await c.req.json().catch(() => null);
  const body = readBody(raw);
  if (!body) return fail(c, 400, 'invalid', 'Invalid progress payload.');
  if (!isDateKey(body.date)) return fail(c, 400, 'invalid', 'Invalid date.');

  const puzzle = await boardForScoring(body.date);
  if (!puzzle) {
    return fail(c, 403, 'not-eligible', 'This chamber can no longer be saved.');
  }

  try {
    const outcome = await saveProgress(
      puzzle,
      body.date,
      userId,
      body.moves,
      body.revision
    );
    if (outcome.kind === 'saved') {
      const response: ProgressResult = {
        type: 'progress',
        revision: outcome.revision,
        savedAt: new Date().toISOString(),
      };
      return c.json(response, 200);
    }
    if (outcome.kind === 'conflict') {
      return c.json(
        { status: 'conflict', saved: outcome.saved },
        409
      );
    }
    if (outcome.kind === 'invalid') {
      return fail(c, 400, 'invalid', outcome.reason);
    }
    const status = outcome.reason === 'rate-limited' ? 429 : 403;
    return fail(c, status, outcome.reason, 'This save was not accepted.');
  } catch (error) {
    console.error('progress failed', error);
    return fail(c, 500, 'unavailable', 'Could not save progress.');
  }
});

api.post('/start', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to time a result.');
  const raw: unknown = await c.req.json().catch(() => null);
  const body = typeof raw === 'object' && raw !== null && 'date' in raw && typeof raw.date === 'string'
    ? { date: raw.date }
    : null;
  if (!body || !isDateKey(body.date)) return fail(c, 400, 'invalid', 'Invalid date.');
  const puzzle = await boardForScoring(body.date);
  if (!puzzle) return fail(c, 403, 'not-eligible', 'This chamber can no longer be timed.');
  try {
    const outcome = await startDailyAttempt(puzzle, body.date, userId);
    if (outcome === 'started') return c.json({ type: 'started' });
    return fail(c, 429, 'rate-limited', 'Could not start the timer.');
  } catch (error) {
    console.error('attempt start failed', error);
    return fail(c, 500, 'unavailable', 'Could not start the timer.');
  }
});

api.post('/complete', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to record a result.');

  const raw: unknown = await c.req.json().catch(() => null);
  const body = completeBody(raw);
  if (!body) return fail(c, 400, 'invalid', 'Invalid completion payload.');
  if (!isDateKey(body.date)) return fail(c, 400, 'invalid', 'Invalid date.');
  if (body.date !== todayKey() && !isEligibleDate(body.date, new Date())) {
    return fail(c, 403, 'not-eligible', 'This day is closed for new results.');
  }

  const puzzle = await boardForScoring(body.date);
  if (!puzzle) {
    return fail(c, 403, 'not-eligible', 'This chamber can no longer be scored.');
  }

  try {
    const username = await reddit.getCurrentUsername();
    const outcome = await completeDaily(
      puzzle,
      body.date,
      userId,
      body.moves,
      username ?? 'Redditor'
    );
    if (outcome.kind === 'verified') {
      const response: CompleteResponse = {
        type: 'complete',
        verified: true,
        length: outcome.length,
        optimal: outcome.optimal,
        best: outcome.best,
        elapsedMs: outcome.elapsedMs,
        streak: outcome.streak,
        flair: outcome.flair,
        community: outcome.community,
      };
      return c.json(response, 200);
    }
    if (outcome.kind === 'invalid') {
      return fail(c, 400, 'invalid', outcome.reason);
    }
    const status = outcome.reason === 'rate-limited' ? 429 : 403;
    const message =
      outcome.reason === 'wipe-guard'
        ? 'Your saved data was just deleted. Wait a minute before saving again.'
        : outcome.reason === 'rate-limited'
          ? 'Too many attempts just now.'
          : 'This result was not accepted.';
    return fail(c, status, outcome.reason, message);
  } catch (error) {
    console.error('completion failed', error);
    return fail(c, 500, 'unavailable', 'Could not record the result.');
  }
});

api.get('/leaderboard', async (c) => {
  const date = c.req.query('date') ?? todayKey();
  if (!isDateKey(date)) return fail(c, 400, 'invalid', 'Invalid date.');
  const resolved = await resolveBoard(new Date(), date);
  if (!resolved || resolved.mode === 'preview') {
    return fail(c, 403, 'not-eligible', 'No leaderboard for this date.');
  }
  try {
    const response: LeaderboardResponse = await readLeaderboard(
      date,
      context.userId ?? null,
      contentRevision(resolved.puzzle)
    );
    return c.json(response);
  } catch (error) {
    console.error('leaderboard read failed', error);
    return fail(c, 500, 'unavailable', 'Could not read leaderboard.');
  }
});

api.get('/community', async (c) => {
  const date = c.req.query('date') ?? todayKey();
  if (!isDateKey(date)) return fail(c, 400, 'invalid', 'Invalid date.');
  const resolved = await resolveBoard(new Date(), date);
  if (!resolved || resolved.mode === 'preview') {
    return fail(c, 403, 'not-eligible', 'No community data for this date.');
  }
  try {
    const userId = context.userId ?? null;
    return c.json(
      await readCommunity(date, userId, contentRevision(resolved.puzzle))
    );
  } catch (error) {
    console.error('community read failed', error);
    return fail(c, 500, 'unavailable', 'Could not read community results.');
  }
});

api.post('/privacy/delete', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'unauthenticated', 'Sign in to delete data.');
  try {
    const outcome = await deletePlayerData(userId);
    const response: DeleteResponse = {
      type: 'deleted',
      dates: outcome.dates,
    };
    return c.json(response, 200);
  } catch (error) {
    console.error('delete failed', error);
    return fail(c, 500, 'unavailable', 'Could not delete saved data.');
  }
});

api.get('/archive', async (c) => {
  const today = todayKey();
  const entries: ArchiveEntry[] = [];
  for (let index = totalDays - 1; index >= 0; index -= 1) {
    const date = dateForIndex(index);
    if (date >= today) continue;
    const board = boardForDate(date);
    if (!board) continue;
    entries.push({
      date,
      dayNumber: dayNumber(date) ?? index + 1,
      title: board.title,
      difficulty: board.difficulty,
    });
  }
  return c.json({ type: 'archive', entries });
});
