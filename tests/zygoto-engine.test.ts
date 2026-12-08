import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import type { ZygotoMove, ZygotoPuzzle } from '../src/shared/zygoto.ts';

let vite: ViteDevServer | undefined;

const load = async <T>(path: string): Promise<T> => {
  vite ??= await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  });
  return await vite.ssrLoadModule(path) as T;
};

after(async () => {
  await vite?.close();
});

const launchRoute: ZygotoMove[] = [
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'down' },
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'up' },
  { snake: 'B', direction: 'left' },
  { snake: 'B', direction: 'left' },
  { snake: 'B', direction: 'left' },
  { snake: 'B', direction: 'up' },
  { snake: 'B', direction: 'left' },
  { snake: 'B', direction: 'up' },
  { snake: 'B', direction: 'left' },
  { snake: 'B', direction: 'left' },
  { snake: 'B', direction: 'down' },
  { snake: 'B', direction: 'down' },
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'up' },
  { snake: 'B', direction: 'up' },
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'down' },
  { snake: 'B', direction: 'right' },
  { snake: 'B', direction: 'up' },
  { snake: 'B', direction: 'up' },
  { snake: 'B', direction: 'up' },
];

type ContentLevel = {
  index: number;
  id: string;
  name: string;
  board: string;
  fallThrough: boolean;
  changeGravity: boolean;
  options: Record<string, boolean>;
  difficulty: 'easy' | 'medium' | 'hard';
};

type ContentModule = {
  zygotoLevels: readonly ContentLevel[];
  zygotoTutorialLevels: readonly ContentLevel[];
  zygotoDailyLevels: readonly ContentLevel[];
  zygotoParForLevel(index: number): number | null;
};

type EngineModule = {
  replayZygotoMoves(
    puzzle: ZygotoPuzzle,
    moves: readonly ZygotoMove[]
  ):
    | { kind: 'legal'; won: boolean; state: { toString(): string } }
    | { kind: 'invalid'; reason: string };
};

describe('Zygoto authoritative content', () => {
  it('keeps three tutorial levels separate from 49 daily levels', async () => {
    const content = await load<ContentModule>('/src/server/content/zygotoLevels.ts');
    assert.equal(content.zygotoLevels.length, 52);
    assert.equal(content.zygotoTutorialLevels.length, 3);
    assert.equal(content.zygotoDailyLevels.length, 49);
    const firstDaily = content.zygotoDailyLevels[0];
    assert.ok(firstDaily);
    assert.equal(firstDaily.index, 3);
    assert.equal(content.zygotoParForLevel(3), 27);
    assert.equal(
      content.zygotoDailyLevels.some((level) => level.index < 3),
      false
    );
  });
});

describe('Zygoto server replay', () => {
  it('verifies the launch puzzle route through the real engine', async () => {
    const content = await load<ContentModule>('/src/server/content/zygotoLevels.ts');
    const engine = await load<EngineModule>('/src/server/core/zygotoEngine.ts');
    const level = content.zygotoDailyLevels[0];
    assert.ok(level);
    const puzzle: ZygotoPuzzle = {
      id: `${level.id}:2026-11-29`,
      date: '2026-11-29',
      dayNumber: 1,
      levelIndex: level.index,
      title: level.name,
      difficulty: level.difficulty,
      par: content.zygotoParForLevel(level.index),
      board: level.board,
      fallThrough: level.fallThrough,
      changeGravity: level.changeGravity,
      options: { ...level.options },
    };
    const replay = engine.replayZygotoMoves(puzzle, launchRoute);
    assert.equal(replay.kind, 'legal', replay.kind === 'invalid' ? replay.reason : '');
    assert.equal(replay.kind === 'legal' && replay.won, true);
  });

  it('rejects unknown sperm, illegal moves, and moves after completion', async () => {
    const content = await load<ContentModule>('/src/server/content/zygotoLevels.ts');
    const engine = await load<EngineModule>('/src/server/core/zygotoEngine.ts');
    const level = content.zygotoDailyLevels[0];
    assert.ok(level);
    const puzzle: ZygotoPuzzle = {
      id: `${level.id}:2026-11-29`,
      date: '2026-11-29',
      dayNumber: 1,
      levelIndex: level.index,
      title: level.name,
      difficulty: level.difficulty,
      par: 27,
      board: level.board,
      fallThrough: level.fallThrough,
      changeGravity: level.changeGravity,
      options: { ...level.options },
    };
    const unknown = engine.replayZygotoMoves(puzzle, [
      { snake: 'U', direction: 'up' },
    ]);
    assert.equal(unknown.kind, 'invalid');
    const unfinished = engine.replayZygotoMoves(puzzle, launchRoute.slice(0, -1));
    assert.equal(unfinished.kind, 'legal');
    assert.equal(unfinished.kind === 'legal' && unfinished.won, false);
    const afterWin = engine.replayZygotoMoves(puzzle, [
      ...launchRoute,
      { snake: 'B', direction: 'left' },
    ]);
    assert.equal(afterWin.kind, 'invalid');
  });
});
