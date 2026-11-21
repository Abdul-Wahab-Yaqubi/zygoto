/**
 * Route-level end-to-end checks against the local harness.
 *
 *   node --experimental-strip-types tools/e2e/routes.ts
 *
 * Exercises the real Hono routes and core modules: init, progress (valid,
 * malformed, stale revision), complete (invalid, valid, duplicate), community,
 * practice and privacy deletion.
 */
import assert from 'node:assert/strict';
import {
  DIRECTIONS,
  move,
  type Direction,
} from '../../src/shared/puzzle.ts';
import { solve } from '../../src/shared/solver.ts';
import { dailyBoards, practiceBoards } from '../../src/server/content/puzzles.ts';
import { dayIndex, todayKey } from '../../src/shared/daily.ts';

const base = process.env.ZF_URL ?? 'http://127.0.0.1:4174';
const user = process.env.ZF_USER ?? 't2_e2e';

const withUser = (path: string): string => {
  const url = new URL(path, base);
  if (!url.searchParams.has('user')) url.searchParams.set('user', user);
  return url.toString();
};

type Json = Record<string, unknown>;

const request = async (
  path: string,
  init?: RequestInit
): Promise<{ status: number; body: Json }> => {
  const response = await fetch(withUser(path), init);
  const body: unknown = await response.json();
  if (typeof body !== 'object' || body === null) {
    throw new Error(`non-object response for ${path}`);
  }
  const record: Json = {};
  for (const [key, value] of Object.entries(body)) record[key] = value;
  return { status: response.status, body: record };
};

const post = (path: string, payload: unknown) =>
  request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });

const reset = await fetch(`${base}/harness/reset`, { method: 'POST' });
assert.equal(reset.status, 200);

const log = (label: string, value: unknown) =>
  console.log(`${label}: ${JSON.stringify(value)}`);

const index = dayIndex(todayKey());
assert.notEqual(index, null);
const board = dailyBoards[index ?? 0];
assert.ok(board, 'today must have a board');

const solution = solve(board);
assert.equal(solution.solved, true);
const shortest = solution.moves.length;
log('today', todayKey());
log('board', { id: board.id, shortest, gates: board.membranes.length });

const blocked: Direction | undefined = DIRECTIONS.find(
  (direction) => move(board, board.body, direction).kind === 'blocked'
);
assert.ok(blocked, 'the board must have at least one blocked direction');

// 1. init
const init = await request('/api/init');
assert.equal(init.status, 200);
assert.equal(init.body.mode, 'daily');
assert.equal(init.body.saveable, true);
assert.equal(init.body.status, 'ready');
const puzzle = init.body.puzzle;
assert.ok(puzzle && typeof puzzle === 'object' && 'id' in puzzle && puzzle.id === board.id);
log('init daily', {
  status: init.status,
  mode: init.body.mode,
  date: init.body.date,
  day: init.body.dayNumber,
  saveable: init.body.saveable,
  community: init.body.community,
});

const guest = await request(`/api/init?user=guest`);
assert.equal(guest.status, 200);
assert.equal(guest.body.signedIn, false);
assert.equal(guest.body.saveable, false);
log('init guest', {
  status: guest.status,
  signedIn: guest.body.signedIn,
  saveable: guest.body.saveable,
});

const preview = await request('/api/init?preview=1');
assert.equal(preview.status, 200);
assert.equal(preview.body.mode, 'preview');
assert.equal(preview.body.saveable, false);
log('init preview', {
  status: preview.status,
  mode: preview.body.mode,
  saveable: preview.body.saveable,
});

// 2. a saved route and completed result from the previous board version must
// not resurface when the day's content revision has moved on
const legacy = await post('/harness/seed-legacy', {
  date: todayKey(),
  moves: ['up', 'up'],
});
assert.equal(legacy.status, 200);
const afterLegacy = await request('/api/init');
assert.equal(afterLegacy.status, 200);
assert.equal(afterLegacy.body.progress, null, 'stale progress must be ignored');
const legacyCommunity = afterLegacy.body.community;
assert.ok(legacyCommunity && typeof legacyCommunity === 'object');
assert.equal(legacyCommunity.finishers, 0, 'stale finishers must be ignored');
log('stale board data', { progress: afterLegacy.body.progress });

// 3. progress: malformed / invalid / valid / stale
const malformed = await post('/api/progress', {
  date: board.id,
  moves: ['diagonal'],
  revision: 0,
});
assert.equal(malformed.status, 400);
log('progress malformed', { status: malformed.status, body: malformed.body });

const invalid = await post('/api/progress', {
  date: todayKey(),
  moves: [blocked],
  revision: 0,
});
assert.equal(invalid.status, 400);
log('progress illegal move', { status: invalid.status, body: invalid.body });

const prefix = solution.moves.slice(0, 2);
const saved = await post('/api/progress', {
  date: todayKey(),
  moves: prefix,
  revision: 0,
});
assert.equal(saved.status, 200);
assert.equal(saved.body.type, 'progress');
assert.equal(saved.body.revision, 1);
log('progress valid', { status: saved.status, body: saved.body });

const stale = await post('/api/progress', {
  date: todayKey(),
  moves: prefix,
  revision: 0,
});
assert.equal(stale.status, 409);
assert.equal(stale.body.status, 'conflict');
log('progress stale revision', { status: stale.status, body: stale.body });

// 3. completion: invalid, valid, duplicate
const notWon = await post('/api/complete', {
  date: todayKey(),
  moves: solution.moves.slice(0, -1),
});
assert.equal(notWon.status, 400);
log('complete not fused', { status: notWon.status, body: notWon.body });

const badTrace = await post('/api/complete', {
  date: todayKey(),
  moves: [blocked, 'up', 'up', 'up'],
});
assert.equal(badTrace.status, 400);
log('complete illegal trace', { status: badTrace.status, body: badTrace.body });

const complete = await post('/api/complete', {
  date: todayKey(),
  moves: solution.moves,
});
assert.equal(complete.status, 200);
assert.equal(complete.body.type, 'complete');
assert.equal(complete.body.verified, true);
assert.equal(complete.body.length, shortest);
assert.equal(complete.body.optimal, shortest);
const firstCommunity = complete.body.community;
assert.ok(firstCommunity && typeof firstCommunity === 'object');
log('complete valid', {
  status: complete.status,
  length: complete.body.length,
  optimal: complete.body.optimal,
  streak: complete.body.streak,
  community: complete.body.community,
});

const duplicate = await post('/api/complete', {
  date: todayKey(),
  moves: solution.moves,
});
assert.equal(duplicate.status, 200);
log('complete duplicate', {
  status: duplicate.status,
  streak: duplicate.body.streak,
  community: duplicate.body.community,
});

const community = await request(`/api/community?date=${todayKey()}`);
assert.equal(community.status, 200);
const finishers = community.body.finishers;
const buckets = community.body.buckets;
assert.equal(finishers, 1, 'duplicate completion must not add a finisher');
assert.ok(Array.isArray(buckets));
assert.equal(buckets.length, 1);
log('community', { status: community.status, body: community.body });

// 4. practice
const practice = await request('/api/practice');
assert.equal(practice.status, 200);
const servedPractice = practice.body.boards;
assert.ok(Array.isArray(servedPractice));
assert.equal(servedPractice.length, practiceBoards.length);
log('practice', {
  status: practice.status,
  count: servedPractice.length,
  ids: servedPractice.map((entry) =>
    typeof entry === 'object' && entry !== null && 'id' in entry ? entry.id : '?'
  ),
});

// 5. an existing post from an older content build gets one update comment
const seededPost = await post('/harness/seed-post', { date: todayKey() });
assert.equal(seededPost.status, 200);
const refreshed = await post('/internal/menu/ensure-daily', {});
assert.equal(refreshed.status, 200);
// The stamp is written only after Reddit accepts the update comment.
const daily = await request(`/harness/daily?date=${todayKey()}`);
assert.match(String(daily.body.contentStamp), /^v\d+\./);
log('post content update', { body: refreshed.body, stamp: daily.body.contentStamp });

// 6. guest cannot write
const guestWrite = await fetch(`${base}/api/progress?user=guest`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ date: todayKey(), moves: prefix, revision: 0 }),
});
assert.equal(guestWrite.status, 401);
log('guest progress', { status: guestWrite.status });

// 7. privacy delete and re-init
const deleted = await post('/api/privacy/delete', {});
assert.equal(deleted.status, 200);
assert.equal(deleted.body.type, 'deleted');
assert.equal(deleted.body.dates, 1);
log('privacy delete', { status: deleted.status, body: deleted.body });

const after = await request('/api/init');
assert.equal(after.status, 200);
const afterCommunity = after.body.community;
assert.ok(afterCommunity && typeof afterCommunity === 'object');
assert.equal(afterCommunity.finishers, 0);
assert.deepEqual(after.body.progress, null);
log('re-init after delete', {
  status: after.status,
  progress: after.body.progress,
  streak: after.body.streak,
  community: after.body.community,
});

const afterWipe = await post('/api/complete', {
  date: todayKey(),
  moves: solution.moves,
});
assert.equal(afterWipe.status, 403);
assert.equal(afterWipe.body.code, 'wipe-guard');
log('complete during wipe guard', { status: afterWipe.status, body: afterWipe.body });

console.log('\nAll route checks passed.');
console.log(`solution: ${solution.moves.join(', ')}`);
