import { redis } from '@devvit/web/server';
import type {
  CommunityBucket,
  CommunitySummary,
  LeaderboardEntry,
  LeaderboardResponse,
  ProgressState,
} from '../../shared/api';
import { MAX_ROUTE_LENGTH } from '../../shared/api';
import {
  DIRECTION_LABELS,
  contentRevision,
  parseDirections,
  replayRoute,
  type ContentPuzzle,
  type Direction,
} from '../../shared/puzzle';
import { solve } from '../../shared/solver';
import { nextStreak } from '../../shared/daily';
import { boardForDate } from './daily';

const WIPE_GUARD_MS = 60_000;
const RATE_LIMIT_PER_HOUR = 900;
const RETENTION_SECONDS = 30 * 24 * 60 * 60;

/**
 * A revised board gets its own storage namespace. The original revision keeps
 * the pre-existing key shape so untouched days retain their saved routes.
 */
const revSuffix = (revision: number): string =>
  revision > 1 ? `:r${revision}` : '';

const progressKey = (date: string, userId: string, revision: number) =>
  `progress:${date}${revSuffix(revision)}:${userId}`;
const firstKey = (date: string, userId: string, revision: number) =>
  `first:${date}${revSuffix(revision)}:${userId}`;
const playerKey = (userId: string) => `player:${userId}`;
const communityKey = (date: string, revision: number) =>
  `community:${date}${revSuffix(revision)}`;
const leaderboardKey = (date: string, revision: number) =>
  `leaderboard:${date}${revSuffix(revision)}`;
const leaderboardUsersKey = (date: string, revision: number) =>
  `leaderboard-users:${date}${revSuffix(revision)}`;
const indexKey = (userId: string) => `index:${userId}`;
const wipeKey = (userId: string) => `wipe:${userId}`;
const rateKey = (date: string, userId: string) => `rl:${date}:${userId}`;

export const parseMoves = (value: unknown): Direction[] | null => {
  if (Array.isArray(value) && value.length > MAX_ROUTE_LENGTH) return null;
  return parseDirections(value);
};

const toNumber = (value: string | undefined): number | null => {
  if (value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseStoredMoves = (value: string | undefined): Direction[] => {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return parseMoves(parsed) ?? [];
  } catch {
    return [];
  }
};

export const loadProgress = async (
  date: string,
  userId: string,
  revision = 1
): Promise<ProgressState> => {
  const hash = await redis.hGetAll(progressKey(date, userId, revision));
  return {
    moves: parseStoredMoves(hash.moves),
    revision: toNumber(hash.revision) ?? 0,
    best: toNumber(hash.best),
    completed: hash.completed === '1',
    startedAt: hash.startedAt ?? null,
    elapsedMs: toNumber(hash.elapsedMs),
    flair: hash.flair || null,
  };
};

export const loadStreak = async (userId: string): Promise<number> => {
  const hash = await redis.hGetAll(playerKey(userId));
  return toNumber(hash.streak) ?? 0;
};

const allowWrite = async (date: string, userId: string): Promise<boolean> => {
  try {
    const key = rateKey(date, userId);
    const count = await redis.incrBy(key, 1);
    if (count === 1) await redis.expire(key, 3600);
    return count <= RATE_LIMIT_PER_HOUR;
  } catch (error) {
    console.error('rate limit check failed', error);
    return true;
  }
};

const recentlyWiped = async (userId: string): Promise<boolean> => {
  const value = await redis.get(wipeKey(userId));
  if (!value) return false;
  const at = Number(value);
  if (!Number.isFinite(at)) return false;
  return Date.now() - at < WIPE_GUARD_MS;
};

const validateTrace = (
  puzzle: ContentPuzzle,
  moves: readonly Direction[]
): { ok: true; won: boolean; length: number } | { ok: false; reason: string } => {
  if (moves.length > MAX_ROUTE_LENGTH) {
    return { ok: false, reason: `route exceeds ${MAX_ROUTE_LENGTH} moves` };
  }
  const result = replayRoute(puzzle, moves);
  if (result.kind === 'blocked') {
    const label = result.reason.kind;
    return {
      ok: false,
      reason: `move ${result.length + 1} is illegal (${label})`,
    };
  }
  return { ok: true, won: result.kind === 'won', length: result.length };
};

export type SaveOutcome =
  | { kind: 'saved'; revision: number }
  | { kind: 'conflict'; saved: ProgressState }
  | { kind: 'invalid'; reason: string }
  | {
      kind: 'blocked';
      reason: 'unauthenticated' | 'rate-limited' | 'wipe-guard' | 'not-eligible';
    };

export const startDailyAttempt = async (
  puzzle: ContentPuzzle,
  date: string,
  userId: string
): Promise<'started' | 'blocked'> => {
  if (await recentlyWiped(userId)) return 'blocked';
  if (!(await allowWrite(date, userId))) return 'blocked';
  const key = progressKey(date, userId, contentRevision(puzzle));
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const tx = await redis.watch(key);
    const startedAt = new Date().toISOString();
    await tx.multi();
    await tx.hSet(key, { startedAt });
    await tx.expire(key, RETENTION_SECONDS);
    const committed = await tx.exec();
    if (committed) {
      await redis.hSet(indexKey(userId), { [date]: startedAt });
      return 'started';
    }
  }
  return 'blocked';
};

export const saveProgress = async (
  puzzle: ContentPuzzle,
  date: string,
  userId: string,
  moves: readonly Direction[],
  expectedRevision: number
): Promise<SaveOutcome> => {
  if (await recentlyWiped(userId)) {
    return { kind: 'blocked', reason: 'wipe-guard' };
  }
  if (!(await allowWrite(date, userId))) {
    return { kind: 'blocked', reason: 'rate-limited' };
  }
  const trace = validateTrace(puzzle, moves);
  if (!trace.ok) return { kind: 'invalid', reason: trace.reason };

  const storageRevision = contentRevision(puzzle);
  const key = progressKey(date, userId, storageRevision);
  try {
    const tx = await redis.watch(key);
    const current = await loadProgress(date, userId, storageRevision);
    if (current.revision !== expectedRevision) {
      await tx.unwatch();
      return { kind: 'conflict', saved: current };
    }
    const revision = current.revision + 1;
    await tx.multi();
    await tx.hSet(key, {
      moves: JSON.stringify(moves),
      revision: String(revision),
      startedAt: current.startedAt ?? new Date().toISOString(),
      ...(current.best !== null ? { best: String(current.best) } : {}),
      ...(current.completed ? { completed: '1' } : {}),
    });
    const result = await tx.exec();
    if (!result) {
      return {
        kind: 'conflict',
        saved: await loadProgress(date, userId, storageRevision),
      };
    }
    await redis.expire(key, RETENTION_SECONDS);
    await redis.hSet(indexKey(userId), { [date]: new Date().toISOString() });
    return { kind: 'saved', revision };
  } catch (error) {
    console.error('progress save failed', error);
    return {
      kind: 'conflict',
      saved: await loadProgress(date, userId, storageRevision),
    };
  }
};

export type CompleteOutcome =
  | {
      kind: 'verified';
      length: number;
      optimal: number;
      best: number;
      elapsedMs: number;
      streak: number;
      flair: string | null;
      community: CommunitySummary;
    }
  | { kind: 'invalid'; reason: string }
  | { kind: 'blocked'; reason: 'rate-limited' | 'wipe-guard' | 'not-eligible' };

export const readCommunity = async (
  date: string,
  userId: string | null,
  revision = 1
): Promise<CommunitySummary> => {
  const hash = await redis.hGetAll(communityKey(date, revision));
  const buckets: CommunityBucket[] = [];
  for (const [field, value] of Object.entries(hash)) {
    if (!field.startsWith('b:')) continue;
    const length = Number(field.slice(2));
    const count = Number(value);
    if (!Number.isFinite(length) || !Number.isFinite(count) || count <= 0) {
      continue;
    }
    buckets.push({ length, count });
  }
  buckets.sort((left, right) => left.length - right.length);

  const yourBest = userId
    ? await loadProgress(date, userId, revision).then((state) => state.best)
    : null;

  return {
    finishers: Number(hash.finishers ?? 0) || 0,
    buckets,
    yourBest,
  };
};

export const readLeaderboard = async (
  date: string,
  userId: string | null,
  revision = 1
): Promise<LeaderboardResponse> => {
  const key = leaderboardKey(date, revision);
  const usersKey = leaderboardUsersKey(date, revision);
  const rows = await redis.zRange(key, 0, 9, { by: 'rank' });
  if (rows.length === 0) return { type: 'leaderboard', entries: [], yourEntry: null };
  const stored = await redis.hGetAll(usersKey);
  const entryFor = (member: string, rank: number): LeaderboardEntry => {
    const prefix = `${member}:`;
    const moves = Number(stored[`${prefix}moves`] ?? 0);
    const elapsedMs = Number(stored[`${prefix}elapsedMs`] ?? 0);
    return {
      rank,
      username: stored[`${prefix}username`] ?? 'Redditor',
      moves: Number.isFinite(moves) ? moves : 0,
      elapsedMs: Number.isFinite(elapsedMs) ? elapsedMs : 0,
      flair: stored[`${prefix}flair`] || null,
    };
  };
  const entries = rows.map((row, index) =>
    entryFor(row.member, index + 1)
  );
  let yourEntry: LeaderboardEntry | null = null;
  if (userId) {
    const rank = await redis.zRank(key, userId);
    if (rank !== undefined) yourEntry = entryFor(userId, rank + 1);
  }
  return { type: 'leaderboard', entries, yourEntry };
};

export const completeDaily = async (
  puzzle: ContentPuzzle,
  date: string,
  userId: string,
  moves: readonly Direction[],
  username: string
): Promise<CompleteOutcome> => {
  if (await recentlyWiped(userId)) {
    return { kind: 'blocked', reason: 'wipe-guard' };
  }
  if (!(await allowWrite(date, userId))) {
    return { kind: 'blocked', reason: 'rate-limited' };
  }
  const trace = validateTrace(puzzle, moves);
  if (!trace.ok) return { kind: 'invalid', reason: trace.reason };
  if (!trace.won) return { kind: 'invalid', reason: 'the route does not fuse' };

  const optimal = solve(puzzle).moves.length;
  const storageRevision = contentRevision(puzzle);
  const key = progressKey(date, userId, storageRevision);
  const guard = firstKey(date, userId, storageRevision);
  const player = playerKey(userId);
  const community = communityKey(date, storageRevision);
  const leaderboard = leaderboardKey(date, storageRevision);
  const leaderboardUsers = leaderboardUsersKey(date, storageRevision);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const tx = await redis.watch(key, guard, player, community, leaderboard, leaderboardUsers);
      const [current, first, playerHash] = await Promise.all([
        loadProgress(date, userId, storageRevision),
        redis.get(guard),
        redis.hGetAll(player),
      ]);

      const previousBest = current.best;
      const best = previousBest === null ? trace.length : Math.min(previousBest, trace.length);
      const lastDate = playerHash.lastDate ?? null;
      const previousStreak = toNumber(playerHash.streak) ?? 0;
      const streak = nextStreak(previousStreak, lastDate, date);
      const now = Date.now();
      const startedAt = current.startedAt ? Date.parse(current.startedAt) : now;
      const elapsedMs = Math.max(0, now - (Number.isFinite(startedAt) ? startedAt : now));
      const flair = playerHash.weekFlair === '1' || streak >= 7
        ? '7-day streak'
        : null;
      const oldRanking = await redis.hGetAll(leaderboardUsers);
      const oldRanked = Number(oldRanking[`${userId}:moves`] ?? 0);
      const oldTime = Number(oldRanking[`${userId}:elapsedMs`] ?? 0);
      const score = trace.length * 100_000_000 + Math.min(elapsedMs, 99_999_999);
      const oldScore = oldRanked > 0
        ? oldRanked * 100_000_000 + Math.min(oldTime, 99_999_999)
        : Number.POSITIVE_INFINITY;
      const newRanking = score < oldScore;

      await tx.multi();
      await tx.hSet(key, {
        moves: JSON.stringify(moves),
        revision: String(current.revision + 1),
        best: String(best),
        completed: '1',
        startedAt: current.startedAt ?? new Date().toISOString(),
        elapsedMs: String(elapsedMs),
        ...(flair ? { flair } : {}),
      });
      await tx.expire(key, RETENTION_SECONDS);
      await tx.hSet(indexKey(userId), { [date]: new Date().toISOString() });
      await tx.hSet(player, {
        streak: String(streak),
        lastDate: date,
        best: String(best),
        ...(flair ? { weekFlair: '1' } : {}),
      });
      await tx.expire(player, RETENTION_SECONDS);

      if (first === undefined) {
        await tx.set(guard, String(trace.length));
        await tx.expire(guard, RETENTION_SECONDS);
        await tx.hIncrBy(community, 'finishers', 1);
        await tx.hIncrBy(community, `b:${trace.length}`, 1);
      } else if (previousBest !== null && previousBest !== trace.length) {
        await tx.hIncrBy(community, `b:${previousBest}`, -1);
        await tx.hIncrBy(community, `b:${trace.length}`, 1);
      }
      await tx.expire(community, RETENTION_SECONDS);
      if (newRanking) {
        await tx.zAdd(leaderboard, { member: userId, score });
        await tx.hSet(leaderboardUsers, {
          [`${userId}:username`]: username,
          [`${userId}:moves`]: String(trace.length),
          [`${userId}:elapsedMs`]: String(elapsedMs),
          [`${userId}:flair`]: flair ?? '',
        });
      } else if (flair) {
        await tx.hSet(leaderboardUsers, { [`${userId}:flair`]: flair });
      }
      await tx.expire(leaderboard, RETENTION_SECONDS);
      await tx.expire(leaderboardUsers, RETENTION_SECONDS);

      const result = await tx.exec();
      if (!result) continue;

      return {
        kind: 'verified',
        length: trace.length,
        optimal,
        best,
        elapsedMs,
        streak,
        flair,
        community: await readCommunity(date, userId, storageRevision),
      };
    } catch (error) {
      console.error('completion transaction failed', error);
    }
  }

  return { kind: 'blocked', reason: 'rate-limited' };
};

export type DeleteOutcome = { kind: 'deleted'; dates: number };

export const deletePlayerData = async (
  userId: string
): Promise<DeleteOutcome> => {
  const index = await redis.hGetAll(indexKey(userId));
  const dates = Object.keys(index);
  let removed = 0;

  for (const date of dates) {
    const board = boardForDate(date);
    const current = board ? contentRevision(board) : 1;
    // Delete the current board's rows and any rows from a superseded revision.
    const revisions = current === 1 ? [1] : [current, 1];
    for (const revision of revisions) {
      const state = await loadProgress(date, userId, revision);
      const guard = await redis.get(firstKey(date, userId, revision));
      if (guard !== undefined) {
        await redis.hIncrBy(communityKey(date, revision), 'finishers', -1);
        if (state.best !== null) {
          await redis.hIncrBy(communityKey(date, revision), `b:${state.best}`, -1);
        }
        await redis.del(firstKey(date, userId, revision));
        removed += 1;
      }
      await redis.del(progressKey(date, userId, revision));
        await redis.zRem(leaderboardKey(date, revision), [userId]);
        await redis.hDel(leaderboardUsersKey(date, revision), [
          `${userId}:username`,
          `${userId}:moves`,
          `${userId}:elapsedMs`,
          `${userId}:flair`,
        ]);
    }
  }

  await redis.del(playerKey(userId), indexKey(userId));
  await redis.set(wipeKey(userId), String(Date.now()));
  await redis.expire(wipeKey(userId), 120);
  return { kind: 'deleted', dates: removed };
};

export const describeMove = (direction: Direction): string =>
  DIRECTION_LABELS[direction];
