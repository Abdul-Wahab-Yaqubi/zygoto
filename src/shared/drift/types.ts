export type Vec = {
  x: number;
  y: number;
};

export type Direction = 'up' | 'down' | 'left' | 'right';

export type DriftLevel = {
  id: string;
  title: string;
  subtitle: string;
  hint: string;
  width: number;
  height: number;
  walls: Vec[];
  spikes: Vec[];
  fruits: Vec[];
  exit: Vec;
  /** Head first, then each body cell back to the tail. */
  start: Vec[];
};

export type DriftState = {
  body: Vec[];
  fruits: Vec[];
  dead: 'void' | 'spike' | null;
  won: boolean;
  moves: number;
};

export type StepResult = {
  state: DriftState;
  frames: Vec[][];
  moved: boolean;
  ate: boolean;
};

export const DIRECTION_STEP: Record<Direction, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const DIRECTIONS: Direction[] = ['up', 'right', 'down', 'left'];
