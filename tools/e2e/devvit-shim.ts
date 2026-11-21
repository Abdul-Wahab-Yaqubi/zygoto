/**
 * Test-only stand-in for the Devvit server runtime.
 *
 * It reuses the real route and core modules; only the platform surface is
 * replaced with an in-memory Redis (with WATCH/MULTI/EXEC versioning) and a
 * mutable request context. This is a local harness, never shipped.
 */

type Entry =
  | { kind: 'string'; value: string; expiresAt: number | null }
  | { kind: 'hash'; value: Map<string, string>; expiresAt: number | null };

export type TestContext = {
  subredditId: string;
  subredditName: string;
  userId: string | undefined;
  username: string | undefined;
  postId: string | undefined;
  postData: Record<string, unknown> | undefined;
  loid: string | undefined;
  appName: string;
  appSlug: string;
  appVersion: string;
  commentId: undefined;
  snoovatar: undefined;
  metadata: Record<string, never>;
};

export const context: TestContext = {
  subredditId: 't5_test',
  subredditName: 'zygotformer_dev',
  userId: 't2_e2e',
  username: 'e2e_player',
  postId: 't3_e2e',
  postData: undefined,
  loid: undefined,
  appName: 'zygotformer',
  appSlug: 'zygotformer',
  appVersion: '0.0.1-e2e',
  commentId: undefined,
  snoovatar: undefined,
  metadata: {},
};

const store = new Map<string, Entry>();
const versions = new Map<string, number>();

const bump = (key: string) => {
  versions.set(key, (versions.get(key) ?? 0) + 1);
};

const alive = (key: string): Entry | undefined => {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
    store.delete(key);
    bump(key);
    return undefined;
  }
  return entry;
};

const ensureHash = (key: string): Map<string, string> => {
  const entry = alive(key);
  if (entry?.kind === 'hash') return entry.value;
  const value = new Map<string, string>();
  store.set(key, { kind: 'hash', value, expiresAt: null });
  return value;
};

const ensureString = (key: string): string | undefined => {
  const entry = alive(key);
  return entry?.kind === 'string' ? entry.value : undefined;
};

type SetOptions = { nx?: boolean; expiration?: Date };

const applySet = (key: string, value: string, options?: SetOptions): string => {
  if (options?.nx && alive(key)) return '';
  store.set(key, {
    kind: 'string',
    value,
    expiresAt: options?.expiration ? options.expiration.getTime() : null,
  });
  bump(key);
  return 'OK';
};

const applyDel = (keys: readonly string[]): void => {
  for (const key of keys) {
    if (store.delete(key)) bump(key);
  }
};

const applyExpire = (key: string, seconds: number): void => {
  const entry = alive(key);
  if (!entry) return;
  entry.expiresAt = Date.now() + seconds * 1000;
  bump(key);
};

const applyIncrBy = (key: string, delta: number): number => {
  const entry = alive(key);
  const current = entry?.kind === 'string' ? Number(entry.value) : 0;
  const next = (Number.isFinite(current) ? current : 0) + delta;
  store.set(key, {
    kind: 'string',
    value: String(next),
    expiresAt: entry?.expiresAt ?? null,
  });
  bump(key);
  return next;
};

const applyHSet = (
  key: string,
  fields: Record<string, string | number>
): number => {
  const hash = ensureHash(key);
  let added = 0;
  for (const [field, value] of Object.entries(fields)) {
    if (!hash.has(field)) added += 1;
    hash.set(field, String(value));
  }
  bump(key);
  return added;
};

const applyHDel = (key: string, fields: readonly string[]): number => {
  const entry = alive(key);
  if (entry?.kind !== 'hash') return 0;
  let removed = 0;
  for (const field of fields) {
    if (entry.value.delete(field)) removed += 1;
  }
  if (removed > 0) bump(key);
  return removed;
};

const applyHIncrBy = (key: string, field: string, delta: number): number => {
  const hash = ensureHash(key);
  const next = Number(hash.get(field) ?? 0) + delta;
  hash.set(field, String(next));
  bump(key);
  return next;
};

type QueuedOp = { run: () => unknown };

class Tx {
  private readonly watched: Map<string, number>;
  private readonly queue: QueuedOp[] = [];

  constructor(keys: readonly string[]) {
    this.watched = new Map(keys.map((key) => [key, versions.get(key) ?? 0]));
  }

  async multi(): Promise<this> {
    return this;
  }

  async unwatch(): Promise<this> {
    this.watched.clear();
    return this;
  }

  async set(key: string, value: string, options?: SetOptions): Promise<this> {
    this.queue.push({ run: () => applySet(key, value, options) });
    return this;
  }

  async del(...keys: string[]): Promise<this> {
    this.queue.push({ run: () => applyDel(keys) });
    return this;
  }

  async expire(key: string, seconds: number): Promise<this> {
    this.queue.push({ run: () => applyExpire(key, seconds) });
    return this;
  }

  async hSet(
    key: string,
    fields: Record<string, string | number>
  ): Promise<this> {
    this.queue.push({ run: () => applyHSet(key, fields) });
    return this;
  }

  async hIncrBy(key: string, field: string, delta: number): Promise<this> {
    this.queue.push({ run: () => applyHIncrBy(key, field, delta) });
    return this;
  }

  async exec(): Promise<unknown[] | null> {
    for (const [key, version] of this.watched) {
      if ((versions.get(key) ?? 0) !== version) return null;
    }
    const results: unknown[] = [];
    for (const op of this.queue) results.push(op.run());
    this.queue.length = 0;
    return results;
  }
}

export const redis = {
  get: async (key: string): Promise<string | undefined> => ensureString(key),
  set: async (
    key: string,
    value: string,
    options?: SetOptions
  ): Promise<string> => applySet(key, value, options),
  del: async (...keys: string[]): Promise<void> => applyDel(keys),
  incrBy: async (key: string, delta: number): Promise<number> =>
    applyIncrBy(key, delta),
  expire: async (key: string, seconds: number): Promise<void> =>
    applyExpire(key, seconds),
  hGet: async (key: string, field: string): Promise<string | undefined> => {
    const entry = alive(key);
    return entry?.kind === 'hash' ? entry.value.get(field) : undefined;
  },
  hSet: async (
    key: string,
    fields: Record<string, string | number>
  ): Promise<number> => applyHSet(key, fields),
  hGetAll: async (key: string): Promise<Record<string, string>> => {
    const entry = alive(key);
    if (entry?.kind !== 'hash') return {};
    return Object.fromEntries(entry.value.entries());
  },
  hDel: async (key: string, fields: string[]): Promise<number> =>
    applyHDel(key, fields),
  hIncrBy: async (key: string, field: string, delta: number): Promise<number> =>
    applyHIncrBy(key, field, delta),
  watch: async (...keys: string[]): Promise<Tx> => new Tx(keys),
};

export const reddit = {
  submitCustomPost: async (options: { title: string }): Promise<{ id: string }> => {
    console.log(`[harness] submitCustomPost: ${options.title}`);
    return { id: `t3_stub_${Date.now()}` };
  },
  submitComment: async (options: { id: string; text: string }): Promise<unknown> => {
    console.log(`[harness] submitComment on ${options.id}: ${options.text}`);
    return { id: `t1_stub_${Date.now()}` };
  },
  getCurrentUsername: async (): Promise<string | undefined> => context.username,
};

export const resetStore = (): void => {
  store.clear();
  versions.clear();
};

export const scheduler = {
  runJob: async (): Promise<string> => 'harness-job',
  cancelJob: async (): Promise<void> => undefined,
};

export const getServerPort = (): number => Number(process.env.PORT ?? 4174);
