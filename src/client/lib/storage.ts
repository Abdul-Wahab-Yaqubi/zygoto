import type { Direction } from '../../shared/puzzle';
import { isDirectionValue } from '../../shared/daily';

const TUTORIAL_KEY = 'zf.seen-tutorial.v1';
const DRAFT_PREFIX = 'zf.draft.v1';

/**
 * Drafts belong to one board. A revised board reads a new key, so a route
 * saved against the previous version of today's chamber is never replayed.
 */
const draftKey = (date: string, revision: number): string =>
  revision > 1
    ? `${DRAFT_PREFIX}.${date}.r${revision}`
    : `${DRAFT_PREFIX}.${date}`;

const safeRead = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeWrite = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage is a convenience only; failure must not block play.
  }
};

const safeRemove = (key: string): void => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore.
  }
};

export const hasSeenTutorial = (): boolean =>
  safeRead(TUTORIAL_KEY) === '1';

export const markTutorialSeen = (): void => {
  safeWrite(TUTORIAL_KEY, '1');
};

export const loadDraft = (date: string, revision = 1): Direction[] | null => {
  const raw = safeRead(draftKey(date, revision));
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    if (!('v' in parsed) || parsed.v !== 1) return null;
    if (!('moves' in parsed) || !Array.isArray(parsed.moves)) return null;
    const moves: Direction[] = [];
    for (const entry of parsed.moves) {
      if (!isDirectionValue(entry)) return null;
      moves.push(entry);
    }
    return moves;
  } catch {
    return null;
  }
};

export const saveDraft = (
  date: string,
  moves: readonly Direction[],
  revision = 1
): void => {
  safeWrite(
    draftKey(date, revision),
    JSON.stringify({ v: 1, moves })
  );
};

export const clearDraft = (date: string, revision = 1): void => {
  safeRemove(draftKey(date, revision));
  // Drop the superseded draft too, so it cannot come back after a revision.
  if (revision > 1) safeRemove(`${DRAFT_PREFIX}.${date}`);
};
