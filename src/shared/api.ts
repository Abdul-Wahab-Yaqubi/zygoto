/**
 * Validated request/response contracts between the Devvit server and the game
 * client. The client never sends a score, date identity, user id or "won" flag:
 * the server replays the move trace against canonical content.
 */
import type { ContentPuzzle, Direction } from './puzzle';

export type ProgressState = {
  moves: readonly Direction[];
  revision: number;
  best: number | null;
  completed: boolean;
  startedAt: string | null;
};

export type CommunityBucket = {
  length: number;
  count: number;
};

export type CommunitySummary = {
  finishers: number;
  buckets: readonly CommunityBucket[];
  yourBest: number | null;
};

export type GameMode = 'daily' | 'archive' | 'preview';

export type InitResponse = {
  type: 'init';
  status: 'ready' | 'unavailable';
  mode: GameMode;
  date: string | null;
  dayNumber: number | null;
  totalDays: number;
  puzzle: ContentPuzzle | null;
  serverTime: string;
  resetAt: string;
  signedIn: boolean;
  saveable: boolean;
  progress: ProgressState | null;
  community: CommunitySummary | null;
  streak: number;
  postUrl: string | null;
  postId: string | null;
};

export type ProgressRequest = {
  date: string;
  moves: readonly Direction[];
  revision: number;
};

export type ProgressResponse = {
  type: 'progress';
  revision: number;
  savedAt: string;
};

export type CompleteRequest = {
  date: string;
  moves: readonly Direction[];
};

export type CompleteResponse = {
  type: 'complete';
  verified: boolean;
  length: number;
  optimal: number;
  best: number | null;
  streak: number;
  community: CommunitySummary;
};

export type DeleteResponse = {
  type: 'deleted';
  dates: number;
};

export type ApiErrorCode =
  | 'invalid'
  | 'conflict'
  | 'unavailable'
  | 'unauthenticated'
  | 'rate-limited'
  | 'wipe-guard'
  | 'not-eligible';

export type ApiErrorResponse = {
  status: 'error';
  code: ApiErrorCode;
  message: string;
};

export type ConflictResponse = {
  status: 'conflict';
  saved: ProgressState;
};

export type ProgressResult = ProgressResponse | ApiErrorResponse | ConflictResponse;

export const MAX_ROUTE_LENGTH = 2048;
