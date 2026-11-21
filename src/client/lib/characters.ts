import type { Marker } from '../../shared/puzzle';

/** Shared character palette and gaze maths, kept out of the component file. */

export type EggMood = 'idle' | 'waiting' | 'happy' | 'blocked';

export type Look = { x: number; y: number };

export const MARKER_COLORS: Record<Marker, string> = {
  A: '#ff6b8b',
  B: '#43a6ff',
  C: '#a97bff',
};

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

/** Direction of gaze, in SVG pixels, limited so pupils stay inside the eyes. */
export const lookToward = (from: Look, to: Look): Look => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return {
    x: clamp((dx / length) * 2.4, -2.4, 2.4),
    y: clamp((dy / length) * 2.4, -2.4, 2.4),
  };
};
