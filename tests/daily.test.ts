import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GRACE_MINUTES,
  START_DATE,
  addDays,
  countdownLabel,
  dateForIndex,
  dayIndex,
  dayNumber,
  formatDateLabel,
  isEligibleDate,
  isDateKey,
  nextResetAt,
  parseDateKey,
  todayKey,
} from '../src/shared/daily.ts';

const utc = (
  year: number,
  month: number,
  day: number,
  hours = 0,
  minutes = 0,
  seconds = 0
) => new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds));

describe('UTC date keys', () => {
  it('accepts real calendar dates only', () => {
    assert.ok(isDateKey('2026-11-20'));
    assert.ok(isDateKey('2028-02-29'));
    assert.equal(isDateKey('2026-02-30'), false);
    assert.equal(isDateKey('2026-13-01'), false);
    assert.equal(isDateKey('20-11-2026'), false);
    assert.equal(isDateKey('2026-11-20T00:00:00Z'), false);
  });

  it('round-trips midnight UTC', () => {
    const date = parseDateKey('2026-12-01');
    assert.ok(date);
    assert.equal(date.toISOString(), '2026-12-01T00:00:00.000Z');
    assert.equal(todayKey(date), '2026-12-01');
  });

  it('handles month, year and leap boundaries', () => {
    assert.equal(addDays('2026-11-30', 1), '2026-12-01');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2028-02-29', 1), '2028-03-01');
    assert.equal(addDays('2026-12-01', -1), '2026-11-30');
  });

  it('indexes days from the manifest start', () => {
    assert.equal(dayIndex(START_DATE), 0);
    assert.equal(dayIndex(addDays(START_DATE, 29)), 29);
    assert.equal(dayNumber(START_DATE), 1);
    assert.equal(dateForIndex(0), START_DATE);
    assert.equal(dateForIndex(29), addDays(START_DATE, 29));
  });

  it('formats a stable English label', () => {
    assert.equal(formatDateLabel('2026-11-20'), 'Fri 20 Nov');
  });
});

describe('reset and grace window', () => {
  it('resets at the next UTC midnight', () => {
    const reset = nextResetAt(utc(2026, 11, 20, 23, 30));
    assert.equal(reset.toISOString(), '2026-11-21T00:00:00.000Z');
  });

  it('counts down without going negative', () => {
    const reset = utc(2026, 11, 21, 0, 0);
    assert.equal(
      countdownLabel(reset, utc(2026, 11, 20, 23, 59, 30)),
      '00:00:30'
    );
    assert.equal(countdownLabel(reset, utc(2026, 11, 21, 0, 1)), '00:00:00');
  });

  it('allows today, and yesterday only during the grace window', () => {
    const now = utc(2026, 11, 21, 0, GRACE_MINUTES - 1);
    assert.equal(isEligibleDate('2026-11-21', now), true);
    assert.equal(isEligibleDate('2026-11-20', now), true);
    assert.equal(isEligibleDate('2026-11-19', now), false);

    const late = utc(2026, 11, 21, 0, GRACE_MINUTES);
    assert.equal(isEligibleDate('2026-11-20', late), false);
  });

  it('does not extend yesterday through the rest of the day', () => {
    const noon = utc(2026, 11, 21, 12, 0);
    assert.equal(isEligibleDate('2026-11-20', noon), false);
    assert.equal(isEligibleDate('2026-11-21', noon), true);
  });
});
