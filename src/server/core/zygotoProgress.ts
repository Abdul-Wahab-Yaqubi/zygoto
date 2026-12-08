import { redis, reddit } from '@devvit/web/server';
import { T1, T3 } from '@devvit/shared-types/tid.js';
import {
  gradeForMoves,
  nextVisitStreak,
  parseZygotoMoves,
  type ZygotoCommunityBucket,
  type ZygotoCommunitySummary,
  type ZygotoLeaderboardEntry,
  type ZygotoLeaderboardResponse,
  type ZygotoMove,
  type ZygotoProgress,
  type ZygotoPuzzle,
} from '../../shared/zygoto';
import { replayZygotoMoves } from './zygotoEngine';

const WRITES_PER_HOUR = 900;
const SHARE_LOCK_SECONDS = 60;
const STICKY_MARKER = 'Zygoto daily results';

const progressKey = (date: string, userId: string) =>
  `zygoto:progress:${date}:${userId}`;
const firstKey = (date: string, userId: string) =>
  `zygoto:first:${date}:${userId}`;
const playerKey = (userId: string) => `zygoto:player:${userId}`;
const indexKey = (userId: string) => `zygoto:index:${userId}`;
const communityKey = (date: string) => `zygoto:community:${date}`;
const leaderboardKey = (date: string) => `zygoto:leaderboard:${date}`;
const leaderboardUsersKey = (date: string) => `zygoto:leaderboard-users:${date}`;
const rateKey = (date: string, userId: string) =>
  `zygoto:rate:${date}:${userId}`;
const shareKey = (date: string, userId: string) =>
  `zygoto:share:${date}:${userId}`;
const scoreThreadKey = (postId: string) => `zygoto:score-thread:${postId}`;

const toNumber = (value: string | undefined): number | null => {
  if (value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

const toInteger = (value: string | undefined, fallback = 0): number => {
  const parsed = toNumber(value);
  return parsed === null ? fallback : Math.floor(parsed);
};

const storedMoves = (value: string | undefined): ZygotoMove[] => {
  if (!value) return [];
  try {
    return parseZygotoMoves(JSON.parse(value)) ?? [];
  } catch {
    return [];
  }
};

export const loadZygotoProgress = async (
  date: string,
  userId: string,
  par: number | null
): Promise<ZygotoProgress> => {
  const hash = await redis.hGetAll(progressKey(date, userId));
  const best = toNumber(hash.best);
  const completed = hash.completed === '1';
  return {
    moves: storedMoves(hash.moves),
    revision: toInteger(hash.revision),
    completed,
    best,
    elapsedMs: toNumber(hash.elapsedMs),
    grade: completed
      ? hash.grade || (best === null ? null : gradeForMoves(best, par))
      : null,
    startedAt: hash.startedAt ?? null,
  };
};

export const loadZygotoStreak = async (
  userId: string
): Promise<{ streak: number; bestStreak: number }> => {
  const hash = await redis.hGetAll(playerKey(userId));
  return {
    streak: toInteger(hash.streak),
    bestStreak: toInteger(hash.bestStreak),
  };
};

export const allowZygotoWrite = async (date: string, userId: string): Promise<boolean> => {
  try {
    const key = rateKey(date, userId);
    const count = await redis.incrBy(key, 1);
    if (count === 1) await redis.expire(key, 3600);
    return count <= WRITES_PER_HOUR;
  } catch (error) {
    console.error('Zygoto rate limit check failed', error);
    return true;
  }
};

const validate = (
  puzzle: ZygotoPuzzle,
  moves: readonly ZygotoMove[]
): { ok: true; won: boolean } | { ok: false; reason: string } => {
  const replay = replayZygotoMoves(puzzle, moves);
  if (replay.kind === 'invalid') return { ok: false, reason: replay.reason };
  if (replay.state.gameEnded && !replay.state.gameWon) {
    return { ok: false, reason: 'The route ends in a loss.' };
  }
  return { ok: true, won: replay.state.gameWon };
};

export type ZygotoSaveOutcome =
  | { kind: 'saved'; revision: number }
  | { kind: 'conflict'; saved: ZygotoProgress }
  | { kind: 'invalid'; reason: string }
  | { kind: 'blocked'; reason: 'rate-limited' | 'not-eligible' };

export const saveZygotoProgress = async (
  puzzle: ZygotoPuzzle,
  userId: string,
  moves: readonly ZygotoMove[],
  expectedRevision: number,
  elapsedMs?: number
): Promise<ZygotoSaveOutcome> => {
  if (!(await allowZygotoWrite(puzzle.date, userId))) {
    return { kind: 'blocked', reason: 'rate-limited' };
  }
  const replay = validate(puzzle, moves);
  if (!replay.ok) return { kind: 'invalid', reason: replay.reason };
  if (replay.won) {
    return { kind: 'invalid', reason: 'Submit the completed route as a result.' };
  }

  const key = progressKey(puzzle.date, userId);
  try {
    const tx = await redis.watch(key);
    const current = await loadZygotoProgress(puzzle.date, userId, puzzle.par);
    if (current.revision !== expectedRevision) {
      await tx.unwatch();
      return { kind: 'conflict', saved: current };
    }
    const now = new Date().toISOString();
    await tx.multi();
    await tx.hSet(key, {
      moves: JSON.stringify(moves),
      revision: String(current.revision + 1),
      startedAt: now,
      ...(current.completed ? { completed: '1' } : {}),
      ...(current.best !== null ? { best: String(current.best) } : {}),
      elapsedMs: String(elapsedMs ?? current.elapsedMs ?? 0),
      ...(current.grade ? { grade: current.grade } : {}),
    });
    await tx.hSet(indexKey(userId), { [puzzle.date]: now });
    const committed = await tx.exec();
    if (!committed) {
      return {
        kind: 'conflict',
        saved: await loadZygotoProgress(puzzle.date, userId, puzzle.par),
      };
    }
    return { kind: 'saved', revision: current.revision + 1 };
  } catch (error) {
    console.error('Zygoto progress save failed', error);
    return {
      kind: 'conflict',
      saved: await loadZygotoProgress(puzzle.date, userId, puzzle.par),
    };
  }
};

export const recordZygotoVisit = async (
  date: string,
  userId: string
): Promise<{ streak: number; bestStreak: number }> => {
  const key = playerKey(userId);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const tx = await redis.watch(key);
      const hash = await redis.hGetAll(key);
      const streak = nextVisitStreak(
        toInteger(hash.streak),
        hash.lastDate ?? null,
        date
      );
      const bestStreak = Math.max(toInteger(hash.bestStreak), streak);
      await tx.multi();
      await tx.hSet(key, {
        streak: String(streak),
        bestStreak: String(bestStreak),
        lastDate: date,
      });
      if (await tx.exec()) return { streak, bestStreak };
    } catch (error) {
      console.error('Zygoto visit update failed', error);
    }
  }
  return loadZygotoStreak(userId);
};

export const startZygotoAttempt = async (
  date: string,
  userId: string,
  countVisit = true,
  activeElapsedMs = 0
): Promise<{ startedAt: string; elapsedMs: number; revision: number; streak: number; bestStreak: number }> => {
  const key = progressKey(date, userId);
  const player = playerKey(userId);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const tx = await redis.watch(key, player);
      const [current, streakHash] = await Promise.all([
        redis.hGetAll(key),
        redis.hGetAll(player),
      ]);
      const now = new Date().toISOString();
      const streak = nextVisitStreak(
        toInteger(streakHash.streak),
        streakHash.lastDate ?? null,
        date
      );
      const bestStreak = Math.max(toInteger(streakHash.bestStreak), streak);
      const replaying = current.completed === '1';
      const revision = toInteger(current.revision) + (replaying ? 1 : 0);
      const startedAt = now;
      const elapsedMs = replaying ? 0 : Math.max(toInteger(current.elapsedMs), activeElapsedMs);
      await tx.multi();
      await tx.hSet(key, { startedAt, elapsedMs: String(elapsedMs), revision: String(revision) });
      if (replaying) await tx.hSet(key, { moves: '[]', completed: '0' });
      if (countVisit) await tx.hSet(player, {
        streak: String(streak),
        bestStreak: String(bestStreak),
        lastDate: date,
      });
      await tx.hSet(indexKey(userId), { [date]: now });
      if (await tx.exec()) {
        return {
          startedAt,
          elapsedMs,
          revision,
          streak: countVisit ? streak : toInteger(streakHash.streak),
          bestStreak: Math.max(toInteger(streakHash.bestStreak), countVisit ? streak : 0),
        };
      }
    } catch (error) {
      console.error('Zygoto attempt start failed', error);
    }
  }
  const [progress, streak] = await Promise.all([
    loadZygotoProgress(date, userId, null),
    loadZygotoStreak(userId),
  ]);
  return {
    startedAt: progress.startedAt ?? new Date().toISOString(),
    elapsedMs: progress.elapsedMs ?? 0,
    revision: progress.revision,
    ...streak,
  };
};

export const readZygotoCommunity = async (
  date: string,
  userId: string | null,
  par: number | null
): Promise<ZygotoCommunitySummary> => {
  const hash = await redis.hGetAll(communityKey(date));
  const buckets: ZygotoCommunityBucket[] = [];
  for (const [field, value] of Object.entries(hash)) {
    if (!field.startsWith('b:')) continue;
    const moves = Number(field.slice(2));
    const count = Number(value);
    if (!Number.isInteger(moves) || !Number.isInteger(count) || count <= 0) continue;
    buckets.push({ moves, count });
  }
  buckets.sort((left, right) => left.moves - right.moves);
  const yourBest = userId
    ? (await loadZygotoProgress(date, userId, par)).best
    : null;
  return {
    finishers: toInteger(hash.finishers),
    buckets,
    yourBest,
  };
};

export const readZygotoLeaderboard = async (
  date: string,
  userId: string | null,
  par: number | null
): Promise<ZygotoLeaderboardResponse> => {
  const key = leaderboardKey(date);
  const rows = await redis.zRange(key, 0, 9, { by: 'rank' });
  if (rows.length === 0) return { type: 'leaderboard', entries: [], yourEntry: null };
  const stored = await redis.hGetAll(leaderboardUsersKey(date));
  const entryFor = (member: string, rank: number): ZygotoLeaderboardEntry => {
    const prefix = `${member}:`;
    const moves = toInteger(stored[`${prefix}moves`]);
    return {
      rank,
      username: stored[`${prefix}username`] || 'Redditor',
      moves,
      elapsedMs: toInteger(stored[`${prefix}elapsedMs`]),
      grade: stored[`${prefix}grade`] || gradeForMoves(moves, par),
    };
  };
  const entries = rows.map((row, index) => entryFor(row.member, index + 1));
  let yourEntry: ZygotoLeaderboardEntry | null = null;
  if (userId) {
    const rank = await redis.zRank(key, userId);
    if (rank !== undefined) yourEntry = entryFor(userId, rank + 1);
  }
  return { type: 'leaderboard', entries, yourEntry };
};

export type ZygotoCompleteOutcome =
  | {
      kind: 'verified';
      scored: boolean;
      moves: number;
      best: number;
      elapsedMs: number;
      grade: string;
      streak: number;
      bestStreak: number;
      progress: ZygotoProgress;
      community: ZygotoCommunitySummary;
    }
  | { kind: 'invalid'; reason: string }
  | { kind: 'blocked'; reason: 'rate-limited' | 'not-eligible' };

export const completeZygoto = async (
  puzzle: ZygotoPuzzle,
  userId: string,
  moves: readonly ZygotoMove[],
  username: string,
  scored: boolean,
  reportedElapsedMs?: number
): Promise<ZygotoCompleteOutcome> => {
  if (!(await allowZygotoWrite(puzzle.date, userId))) {
    return { kind: 'blocked', reason: 'rate-limited' };
  }
  if (puzzle.id.split(':').at(-1) !== puzzle.date) {
    return { kind: 'invalid', reason: 'Puzzle identity mismatch.' };
  }
  const replay = validate(puzzle, moves);
  if (!replay.ok) return { kind: 'invalid', reason: replay.reason };
  if (!replay.won) return { kind: 'invalid', reason: 'The route does not finish the puzzle.' };

  const key = progressKey(puzzle.date, userId);
  const guard = firstKey(puzzle.date, userId);
  const player = playerKey(userId);
  const community = communityKey(puzzle.date);
  const leaderboard = leaderboardKey(puzzle.date);
  const leaderboardUsers = leaderboardUsersKey(puzzle.date);
  const now = Date.now();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const tx = await redis.watch(key, guard, player, community, leaderboard, leaderboardUsers);
      const [current, first, playerHash, oldRanking] = await Promise.all([
        loadZygotoProgress(puzzle.date, userId, puzzle.par),
        redis.get(guard),
        redis.hGetAll(player),
        redis.hGetAll(leaderboardUsers),
      ]);
      const previousBest = current.best;
      const best = previousBest === null ? moves.length : Math.min(previousBest, moves.length);
      const oldMoves = toNumber(oldRanking[`${userId}:moves`]);
      const oldTime = toNumber(oldRanking[`${userId}:elapsedMs`]);
      const startedAt = current.startedAt ? Date.parse(current.startedAt) : now;
      const fallbackElapsedMs = Math.max(0, now - (Number.isFinite(startedAt) ? startedAt : now));
      const elapsedMs = reportedElapsedMs !== undefined && Number.isFinite(reportedElapsedMs)
        ? Math.min(Math.max(0, Math.floor(reportedElapsedMs)), 604_800_000)
        : fallbackElapsedMs;
      const bestElapsedMs = oldMoves === null || moves.length < oldMoves
        ? elapsedMs
        : moves.length === oldMoves
          ? Math.min(oldTime ?? elapsedMs, elapsedMs)
          : oldTime ?? elapsedMs;
      const grade = gradeForMoves(moves.length, puzzle.par);
      const bestGrade = gradeForMoves(best, puzzle.par);
      const streak = nextVisitStreak(
        toInteger(playerHash.streak),
        playerHash.lastDate ?? null,
        puzzle.date
      );
      const bestStreak = Math.max(toInteger(playerHash.bestStreak), streak);
      const score = best * 100_000_000 + Math.min(bestElapsedMs, 99_999_999);
      const oldScore = oldMoves === null
        ? Number.POSITIVE_INFINITY
        : oldMoves * 100_000_000 + Math.min(oldTime ?? 0, 99_999_999);
      const improved = scored && score < oldScore;
      const nowIso = new Date(now).toISOString();

      await tx.multi();
      await tx.hSet(key, {
        moves: JSON.stringify(moves),
        revision: String(current.revision + 1),
        completed: '1',
        best: String(best),
        elapsedMs: String(bestElapsedMs),
        grade: bestGrade,
        startedAt: current.startedAt ?? nowIso,
      });
      await tx.hSet(indexKey(userId), {
        [puzzle.date]: nowIso,
        [`done:${puzzle.date}`]: '1',
        [`best:${puzzle.date}`]: String(best),
      });
      if (scored) {
        await tx.hSet(player, {
          streak: String(streak),
          bestStreak: String(bestStreak),
          lastDate: puzzle.date,
        });
      }
      if (first === undefined) {
        await tx.set(guard, '1');
        if (scored) {
          await tx.hIncrBy(community, 'finishers', 1);
          await tx.hIncrBy(community, `b:${best}`, 1);
        }
      } else if (previousBest !== null && previousBest !== best && scored) {
        await tx.hIncrBy(community, `b:${previousBest}`, -1);
        await tx.hIncrBy(community, `b:${best}`, 1);
      }
      const displayName = username.trim().slice(0, 40) || 'Redditor';
      if (improved) {
        await tx.zAdd(leaderboard, { member: userId, score });
        await tx.hSet(leaderboardUsers, {
          [`${userId}:username`]: displayName,
          [`${userId}:moves`]: String(best),
          [`${userId}:elapsedMs`]: String(bestElapsedMs),
          [`${userId}:grade`]: bestGrade,
        });
      } else if (scored && oldMoves !== null) {
        // Keep the leaderboard row's Reddit username current even when the
        // player did not beat their own best.
        await tx.hSet(leaderboardUsers, { [`${userId}:username`]: displayName });
      }
      if (!(await tx.exec())) continue;

      const [progress, visit, summary] = await Promise.all([
        loadZygotoProgress(puzzle.date, userId, puzzle.par),
        scored ? { streak, bestStreak } : loadZygotoStreak(userId),
        readZygotoCommunity(puzzle.date, userId, puzzle.par),
      ]);
      return {
        kind: 'verified',
        scored,
        moves: moves.length,
        best,
        elapsedMs,
        grade,
        ...visit,
        progress,
        community: summary,
      };
    } catch (error) {
      console.error('Zygoto completion transaction failed', error);
    }
  }
  return { kind: 'blocked', reason: 'rate-limited' };
};

/**
 * Finds (or creates and sticks) the app's score thread on the daily post, so
 * player results are replies in that one thread instead of top-level comments.
 */
const ensureScoreThread = async (postId: string): Promise<string | null> => {
  const key = scoreThreadKey(postId);
  const saved = await redis.hGetAll(key);
  if (saved.commentId) return saved.commentId;

  const lock = `${key}:lock`;
  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const acquired = await redis.set(lock, token, {
    nx: true,
    expiration: new Date(Date.now() + SHARE_LOCK_SECONDS * 1000),
  });
  if (!acquired) {
    // Another share is setting the thread up; give it a moment to publish the id.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      const pending = await redis.hGetAll(key);
      if (pending.commentId) return pending.commentId;
    }
    return null;
  }

  try {
    const recheck = await redis.hGetAll(key);
    if (recheck.commentId) return recheck.commentId;

    // Redis can be reset, so adopt an existing app sticky before making another.
    try {
      const comments = await reddit
        .getComments({ postId: T3(postId), limit: 100, pageSize: 100 })
        .all();
      const existing = comments.find(
        (entry) => entry.stickied && entry.body.includes(STICKY_MARKER)
      );
      if (existing) {
        await redis.hSet(key, { commentId: existing.id });
        return existing.id;
      }
    } catch (error) {
      console.error('Zygoto score thread lookup failed', error);
    }

    const created = await reddit.submitComment({
      id: T3(postId),
      runAs: 'APP',
      text: [
        `**${STICKY_MARKER}**`,
        'Finished today’s Zygoto? Post your result as a reply to this comment.',
        'No board details or route spoilers, please.',
      ].join('\n\n'),
    });
    try {
      await created.distinguish(true);
    } catch (error) {
      console.error('Zygoto score thread could not be stickied', error);
    }
    await redis.hSet(key, { commentId: created.id, createdAt: new Date().toISOString() });
    return created.id;
  } catch (error) {
    console.error('Zygoto score thread creation failed', error);
    return null;
  } finally {
    await redis.del(lock);
  }
};

export const shareZygotoResult = async (
  puzzle: ZygotoPuzzle,
  userId: string,
  postId: string
): Promise<{ shared: boolean; commentId: string | null }> => {
  const key = shareKey(puzzle.date, userId);
  const saved = await redis.hGetAll(key);
  if (saved.commentId) return { shared: true, commentId: saved.commentId };
  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const acquired = await redis.set(`${key}:lock`, token, {
    nx: true,
    expiration: new Date(Date.now() + SHARE_LOCK_SECONDS * 1000),
  });
  if (!acquired) return { shared: false, commentId: null };
  try {
    const existing = await redis.hGetAll(key);
    if (existing.commentId) return { shared: true, commentId: existing.commentId };
    const progress = await loadZygotoProgress(puzzle.date, userId, puzzle.par);
    if (!progress.completed || progress.best === null) {
      return { shared: false, commentId: null };
    }
    const streak = await loadZygotoStreak(userId);
    const threadId = await ensureScoreThread(postId);
    if (!threadId) return { shared: false, commentId: null };
    const comment = await reddit.submitComment({
      id: T1(threadId),
      runAs: 'APP',
      text: [
        `I finished Zygoto #${puzzle.dayNumber}: **${progress.grade ?? 'Finisher'}** — **${progress.best} moves**.`,
        streak.streak > 0 ? `My daily streak is **${streak.streak} ${streak.streak === 1 ? 'day' : 'days'}**.` : '',
        'No board details or route spoilers.',
      ].filter(Boolean).join('\n\n'),
    });
    await redis.hSet(key, {
      commentId: comment.id,
      sharedAt: new Date().toISOString(),
    });
    return { shared: true, commentId: comment.id };
  } catch (error) {
    console.error('Zygoto result share failed', error);
    return { shared: false, commentId: null };
  } finally {
    await redis.del(`${key}:lock`);
  }
};

export const loadZygotoArchiveIndex = async (
  userId: string
): Promise<Record<string, string>> => redis.hGetAll(indexKey(userId));
