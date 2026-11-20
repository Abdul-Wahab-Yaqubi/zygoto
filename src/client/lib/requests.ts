import type {
  ApiErrorResponse,
  CompleteRequest,
  CompleteResponse,
  ConflictResponse,
  DeleteResponse,
  InitResponse,
  ProgressRequest,
  ProgressResponse,
  ProgressState,
} from '../../shared/api';
import type { ContentPuzzle } from '../../shared/puzzle';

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

const isContentPuzzle = (value: unknown): value is ContentPuzzle =>
  isObject(value) &&
  typeof value.id === 'string' &&
  typeof value.title === 'string' &&
  typeof value.width === 'number' &&
  typeof value.height === 'number' &&
  Array.isArray(value.walls) &&
  Array.isArray(value.body) &&
  Array.isArray(value.receptors) &&
  Array.isArray(value.membranes) &&
  isObject(value.goal);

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

export const fetchPractice = async (): Promise<
  { kind: 'ok'; boards: readonly ContentPuzzle[] } | { kind: 'error'; message: string }
> => {
  try {
    const response = await fetch('/api/practice');
    const value = await readJson(response);
    if (response.ok && isObject(value) && Array.isArray(value.boards)) {
      const boards = value.boards.filter(isContentPuzzle);
      if (boards.length === value.boards.length) {
        return { kind: 'ok', boards };
      }
    }
    return { kind: 'error', message: 'Practice chambers are unavailable.' };
  } catch {
    return { kind: 'error', message: 'Practice chambers are unavailable.' };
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
