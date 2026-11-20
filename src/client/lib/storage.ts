import type { Direction } from '../../shared/puzzle';
import { isDirectionValue } from '../../shared/daily';

const TUTORIAL_KEY = 'zf.seen-tutorial.v1';
const DRAFT_PREFIX = 'zf.draft.v1.';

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

export const loadDraft = (date: string): Direction[] | null => {
  const raw = safeRead(`${DRAFT_PREFIX}${date}`);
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

export const saveDraft = (date: string, moves: readonly Direction[]): void => {
  safeWrite(
    `${DRAFT_PREFIX}${date}`,
    JSON.stringify({ v: 1, moves })
  );
};

export const clearDraft = (date: string): void => {
  safeRemove(`${DRAFT_PREFIX}${date}`);
};
