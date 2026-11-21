import type { Marker } from '../../shared/puzzle';

/** Shared character palette and gaze maths, kept out of the component file. */

export type EggMood = 'idle' | 'waiting' | 'happy' | 'blocked';

export type Look = { x: number; y: number };

/**
 * Receptors are identified by colour alone. These are the colours that the
 * membrane bar, the receptor gem and the feedback copy all share.
 */
export const MARKER_COLORS: Record<Marker, string> = {
  A: '#ff4d6d',
  B: '#3f8cff',
  C: '#a35bff',
};

export const MARKER_NAMES: Record<Marker, string> = {
  A: 'red',
  B: 'blue',
  C: 'purple',
};

export const markerName = (marker: Marker): string => MARKER_NAMES[marker];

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
