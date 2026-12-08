import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ZYGOTO_DAILY_POOL_SIZE,
  ZYGOTO_MAX_MOVES,
  ZYGOTO_START_DATE,
  gradeForMoves,
  isReleasedZygotoDate,
  nextVisitStreak,
  parseZygotoMoves,
  zygotoDateForIndex,
  zygotoDayIndex,
  zygotoDayNumber,
  zygotoPoolIndexForDate,
  zygotoResetAt,
} from '../src/shared/zygoto.ts';

const utc = (day: number, hour = 0, minute = 0) =>
  new Date(Date.UTC(2026, 10, day, hour, minute));

describe('Zygoto daily calendar', () => {
  it('starts on the configured UTC date', () => {
    assert.equal(zygotoDayIndex(ZYGOTO_START_DATE), 0);
    assert.equal(zygotoDayNumber(ZYGOTO_START_DATE), 1);
    assert.equal(zygotoPoolIndexForDate(ZYGOTO_START_DATE), 0);
    assert.equal(zygotoDateForIndex(0), ZYGOTO_START_DATE);
  });

  it('cycles deterministically through the daily pool', () => {
    assert.equal(zygotoPoolIndexForDate('2026-11-30'), 17);
    assert.equal(zygotoPoolIndexForDate('2026-12-01'), 34);
    assert.equal(
      zygotoPoolIndexForDate(zygotoDateForIndex(ZYGOTO_DAILY_POOL_SIZE)),
      0
    );
    for (let index = 0; index < ZYGOTO_DAILY_POOL_SIZE * 3; index += 1) {
      const poolIndex = zygotoPoolIndexForDate(zygotoDateForIndex(index));
      assert.ok(poolIndex !== null && poolIndex >= 0 && poolIndex < ZYGOTO_DAILY_POOL_SIZE);
    }
  });

  it('rejects dates before launch and future dates', () => {
    const now = utc(29, 12);
    assert.equal(isReleasedZygotoDate('2026-11-28', now), false);
    assert.equal(isReleasedZygotoDate('2026-11-29', now), true);
    assert.equal(isReleasedZygotoDate('2026-11-30', now), false);
    assert.equal(isReleasedZygotoDate('not-a-date', now), false);
  });

  it('resets at the next UTC midnight', () => {
    assert.equal(zygotoResetAt(utc(29, 23, 30)), '2026-11-30T00:00:00.000Z');
  });
});

describe('Zygoto move grading', () => {
  it('uses move count thresholds around par', () => {
    assert.equal(gradeForMoves(27, 27), 'Perfect');
    assert.equal(gradeForMoves(31, 27), 'Brilliant');
    assert.equal(gradeForMoves(33, 27), 'Great');
    assert.equal(gradeForMoves(38, 27), 'Finisher');
    assert.equal(gradeForMoves(80, null), 'Finisher');
  });
});

describe('Zygoto visit streaks', () => {
  it('counts a visit once per day', () => {
    assert.equal(nextVisitStreak(0, null, '2026-11-29'), 1);
    assert.equal(nextVisitStreak(1, '2026-11-29', '2026-11-29'), 1);
  });

  it('extends consecutive days and resets after a gap', () => {
    assert.equal(nextVisitStreak(1, '2026-11-29', '2026-11-30'), 2);
    assert.equal(nextVisitStreak(8, '2026-11-29', '2026-12-01'), 1);
  });
});

describe('Zygoto move payload validation', () => {
  it('accepts only known snakes and directions', () => {
    assert.deepEqual(parseZygotoMoves([{ snake: 'R', direction: 'up' }]), [
      { snake: 'R', direction: 'up' },
    ]);
    assert.equal(parseZygotoMoves([{ snake: 'r', direction: 'up' }]), null);
    assert.equal(parseZygotoMoves([{ snake: 'R', direction: 'north' }]), null);
    assert.equal(parseZygotoMoves([{ snake: 'R' }]), null);
  });

  it('caps submitted routes', () => {
    const moves = Array.from({ length: ZYGOTO_MAX_MOVES }, () => ({
      snake: 'R',
      direction: 'up' as const,
    }));
    assert.equal(parseZygotoMoves(moves)?.length, ZYGOTO_MAX_MOVES);
    assert.equal(parseZygotoMoves([...moves, moves[0]]), null);
  });
});
