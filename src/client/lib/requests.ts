import type {
  ArchiveEntry,
  ArchiveResponse,
  ApiErrorResponse,
  CompleteRequest,
  CompleteResponse,
  ConflictResponse,
  DeleteResponse,
  InitResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  ProgressRequest,
  ProgressResponse,
  ProgressState,
} from '../../shared/api';

export type InitResult =
  | { kind: 'ok'; value: InitResponse }
  | { kind: 'error'; message: string };

export type SaveResult =
  | { kind: 'ok'; value: ProgressResponse }
  | { kind: 'conflict'; saved: ProgressState }
  | { kind: 'error'; code: string; message: string };

export type CompleteResult =
  | { kind: 'ok'; value: CompleteResponse }
  | { kind: 'error'; code: string; message: string };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isInitResponse = (value: unknown): value is InitResponse =>
  isObject(value) && value.type === 'init' && typeof value.status === 'string';

const isProgressResponse = (value: unknown): value is ProgressResponse =>
  isObject(value) && value.type === 'progress';

const isCompleteResponse = (value: unknown): value is CompleteResponse =>
  isObject(value) && value.type === 'complete';

const isConflict = (value: unknown): value is ConflictResponse =>
  isObject(value) && value.status === 'conflict' && isObject(value.saved);

const isApiError = (value: unknown): value is ApiErrorResponse =>
  isObject(value) && value.status === 'error' && typeof value.message === 'string';

const readJson = async (response: Response): Promise<unknown> => {
  try {
    const parsed: unknown = await response.json();
    return parsed;
  } catch {
    return null;
  }
};

const isArchiveEntry = (value: unknown): value is ArchiveEntry =>
  isObject(value) &&
  typeof value.date === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
  typeof value.dayNumber === 'number' &&
  typeof value.title === 'string' &&
  (value.difficulty === 'easy' || value.difficulty === 'medium' || value.difficulty === 'hard');

const errorMessage = (value: unknown): string =>
  isApiError(value) ? value.message : 'The server did not accept the request.';

export const fetchInit = async (
  date: string | null,
  signal?: AbortSignal
): Promise<InitResult> => {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  try {
    const response = await fetch(
      `/api/init${query}`,
      signal ? { signal } : {}
    );
    const value = await readJson(response);
    if (!response.ok || !isInitResponse(value)) {
      return { kind: 'error', message: errorMessage(value) };
    }
    return { kind: 'ok', value };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { kind: 'error', message: 'aborted' };
    }
    return { kind: 'error', message: 'Could not reach the chamber.' };
  }
};

export const postProgress = async (
  body: ProgressRequest
): Promise<SaveResult> => {
  try {
    const response = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const value = await readJson(response);
    if (response.status === 409 && isConflict(value)) {
      return { kind: 'conflict', saved: value.saved };
    }
    if (response.ok && isProgressResponse(value)) {
      return { kind: 'ok', value };
    }
    return {
      kind: 'error',
      code: isApiError(value) ? value.code : 'unavailable',
      message: errorMessage(value),
    };
  } catch {
    return {
      kind: 'error',
      code: 'offline',
      message: 'Network unavailable.',
    };
  }
};

export const postAttemptStart = async (date: string): Promise<void> => {
  try {
    await fetch('/api/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ date }),
    });
  } catch {
    // Completion remains replay-verified; the server falls back to its receipt time.
  }
};

export const postComplete = async (
  body: CompleteRequest
): Promise<CompleteResult> => {
  try {
    const response = await fetch('/api/complete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const value = await readJson(response);
    if (response.ok && isCompleteResponse(value)) {
      return { kind: 'ok', value };
    }
    return {
      kind: 'error',
      code: isApiError(value) ? value.code : 'unavailable',
      message: errorMessage(value),
    };
  } catch {
    return {
      kind: 'error',
      code: 'offline',
      message: 'Network unavailable.',
    };
  }
};

export const fetchLeaderboard = async (
  date: string
): Promise<LeaderboardResponse> => {
  try {
    const response = await fetch(`/api/leaderboard?date=${encodeURIComponent(date)}`);
    const value: unknown = await readJson(response);
    if (
      response.ok &&
      isObject(value) &&
      value.type === 'leaderboard' &&
      Array.isArray(value.entries)
    ) {
      const entries = value.entries.filter((entry): entry is LeaderboardEntry =>
        isObject(entry) &&
        typeof entry.rank === 'number' &&
        typeof entry.username === 'string' &&
        typeof entry.moves === 'number' &&
        typeof entry.elapsedMs === 'number' &&
        (typeof entry.flair === 'string' || entry.flair === null)
      );
      const yourEntry = value.yourEntry;
      return {
        type: 'leaderboard',
        entries,
        yourEntry: isObject(yourEntry) &&
          typeof yourEntry.rank === 'number' &&
          typeof yourEntry.username === 'string' &&
          typeof yourEntry.moves === 'number' &&
          typeof yourEntry.elapsedMs === 'number' &&
          (typeof yourEntry.flair === 'string' || yourEntry.flair === null)
          ? yourEntry as LeaderboardEntry
          : null,
      };
    }
  } catch {
    // The result sheet keeps working if leaderboard data is unavailable.
  }
  return { type: 'leaderboard', entries: [], yourEntry: null };
};

export const fetchArchive = async (): Promise<
  { kind: 'ok'; archive: ArchiveResponse } | { kind: 'error'; message: string }
> => {
  try {
    const response = await fetch('/api/archive');
    const value = await readJson(response);
    if (response.ok && isObject(value) && value.type === 'archive' && Array.isArray(value.entries)) {
      const entries = value.entries.filter(isArchiveEntry);
      if (entries.length === value.entries.length) {
        return { kind: 'ok', archive: { type: 'archive', entries } };
      }
    }
    return { kind: 'error', message: 'The archive is unavailable.' };
  } catch {
    return { kind: 'error', message: 'The archive is unavailable.' };
  }
};

export const deleteMyData = async (): Promise<DeleteResponse | null> => {
  try {
    const response = await fetch('/api/privacy/delete', { method: 'POST' });
    const value = await readJson(response);
    if (response.ok && isObject(value) && value.type === 'deleted') {
      return { type: 'deleted', dates: Number(value.dates ?? 0) };
    }
    return null;
  } catch {
    return null;
  }
};
