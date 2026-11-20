/**
 * UTC daily calendar shared by the server and the client.
 *
 * The server owns the date: a post is bound to one immutable puzzle date, and
 * the client only renders the countdown from `resetAt`. Client clocks and
 * timezones never select the puzzle.
 */

export const START_DATE = '2026-11-20';

export const DAY_MS = 24 * 60 * 60 * 1000;

/** A completion for yesterday still counts until ten minutes after midnight. */
export const GRACE_MINUTES = 10;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const parseDateKey = (value: string): Date | null => {
  if (!DATE_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  if (date.toISOString().slice(0, 10) !== value) return null;
  return date;
};

export const isDateKey = (value: string): boolean => parseDateKey(value) !== null;

export const isDirectionValue = (value: unknown): value is 'up' | 'down' | 'left' | 'right' =>
  value === 'up' || value === 'down' || value === 'left' || value === 'right';

export const dateKeyOf = (date: Date): string => date.toISOString().slice(0, 10);

export const todayKey = (now: Date = new Date()): string => dateKeyOf(now);

export const addDays = (key: string, days: number): string => {
  const date = parseDateKey(key);
  if (!date) return key;
  return dateKeyOf(new Date(date.getTime() + days * DAY_MS));
};

export const dayIndex = (key: string): number | null => {
  const date = parseDateKey(key);
  const start = parseDateKey(START_DATE);
  if (!date || !start) return null;
  return Math.round((date.getTime() - start.getTime()) / DAY_MS);
};

export const dateForIndex = (index: number): string => addDays(START_DATE, index);

export const dayNumber = (key: string): number | null => {
  const index = dayIndex(key);
  return index === null ? null : index + 1;
};

export const nextResetAt = (now: Date): Date => {
  const reset = new Date(now.getTime());
  reset.setUTCHours(24, 0, 0, 0);
  return reset;
};

export const isWithinGrace = (now: Date): boolean =>
  now.getUTCHours() === 0 && now.getUTCMinutes() < GRACE_MINUTES;

/**
 * Whether `date` may still be recorded as a scored completion at `now`.
 * Today is always eligible; yesterday is eligible only during the grace
 * window, which credits the original date rather than a new one.
 */
export const isEligibleDate = (date: string, now: Date): boolean => {
  const today = todayKey(now);
  if (date === today) return true;
  return date === addDays(today, -1) && isWithinGrace(now);
};

/**
 * Streak after recording `date`. A completion for yesterday that arrives
 * during the grace window credits the original date without resetting or
 * double-counting a streak that already includes today.
 */
export const nextStreak = (
  previousStreak: number,
  lastDate: string | null,
  date: string
): number => {
  if (lastDate === date) return Math.max(1, previousStreak);
  if (lastDate === addDays(date, -1)) return previousStreak + 1;
  if (lastDate === addDays(date, 1)) return Math.max(1, previousStreak);
  return 1;
};

export const formatDateLabel = (key: string): string => {
  const date = parseDateKey(key);
  if (!date) return key;
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
};

export const countdownLabel = (resetAt: Date, now: Date): string => {
  const remaining = Math.max(0, resetAt.getTime() - now.getTime());
  const hours = Math.floor(remaining / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}:${String(seconds).padStart(2, '0')}`;
};
