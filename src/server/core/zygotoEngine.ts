import { runInNewContext } from 'node:vm';
import dsSource from '../../../public/snakebird/js/ds.js?raw';
import gameStateSource from '../../../public/snakebird/js/GameState.js?raw';
import gameTransitionSource from '../../../public/snakebird/js/gameTransition.js?raw';
import type {
  ZygotoDirection,
  ZygotoMove,
  ZygotoPuzzle,
} from '../../shared/zygoto';

export type ZygotoEngineState = {
  gravity: [number, number];
  gameEnded: boolean;
  gameWon: boolean;
  snakeToCharacter: string[];
  clone(): ZygotoEngineState;
  toString(): string;
};

type Transition = (
  state: ZygotoEngineState,
  snake: string,
  direction: [number, number],
  fallThrough: boolean,
  gravity: [number, number],
  moveInfo: false,
  changeGravity: boolean,
  options: Record<string, boolean>
) => ZygotoEngineState | null;

type ZygotoEngine = {
  GameState: new (board: string) => ZygotoEngineState;
  gameTransition: Transition;
  down: [number, number];
};

const directions: Readonly<Record<ZygotoDirection, [number, number]>> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
};

export const createZygotoEngine = (
  dataStructures = dsSource,
  gameState = gameStateSource,
  gameTransition = gameTransitionSource
): ZygotoEngine => {
  const value: unknown = runInNewContext(
    `${dataStructures}\n${gameState}\n${gameTransition}\n({ GameState, gameTransition, down: DOWN });`
  );
  if (typeof value !== 'object' || value === null) {
    throw new Error('Could not initialize the Zygoto rules engine.');
  }
  return value as ZygotoEngine;
};

export const zygotoEngine = createZygotoEngine();

export type ZygotoReplayResult =
  | { kind: 'legal'; won: boolean; state: ZygotoEngineState }
  | { kind: 'invalid'; reason: string };

export const replayZygotoMoves = (
  puzzle: ZygotoPuzzle,
  moves: readonly ZygotoMove[]
): ZygotoReplayResult => {
  let state: ZygotoEngineState;
  try {
    state = new zygotoEngine.GameState(puzzle.board);
  } catch {
    return { kind: 'invalid', reason: 'The puzzle board is invalid.' };
  }

  for (let index = 0; index < moves.length; index += 1) {
    const move = moves[index];
    if (!move) return { kind: 'invalid', reason: 'Missing move.' };
    if (state.gameEnded) {
      return { kind: 'invalid', reason: `move ${index + 1} occurs after the game ended` };
    }
    if (!state.snakeToCharacter.includes(move.snake)) {
      return { kind: 'invalid', reason: `move ${index + 1} selects an unknown sperm` };
    }
    try {
      const next = zygotoEngine.gameTransition(
        state,
        move.snake,
        directions[move.direction],
        puzzle.fallThrough,
        state.gravity,
        false,
        puzzle.changeGravity,
        { ...puzzle.options }
      );
      if (!next) {
        return { kind: 'invalid', reason: `move ${index + 1} is illegal` };
      }
      state = next;
    } catch {
      return { kind: 'invalid', reason: `move ${index + 1} is illegal` };
    }
  }

  return { kind: 'legal', won: state.gameWon, state };
};
