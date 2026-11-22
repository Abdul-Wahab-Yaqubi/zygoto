/**
 * The three teaching chambers for the grayscale rule prototype.
 * Every board is validated and solved by tools/validate-puzzles.ts.
 */
import type { Puzzle } from './puzzle.ts';

export const teachingPuzzles: readonly [Puzzle, Puzzle, Puzzle] = [
  {
    id: 'teach-1-head-leads',
    title: 'The head leads',
    objective:
      'Walk the head onto the ringed cell. The body follows the path you leave behind.',
    lesson: 'Movement and following',
    width: 4,
    height: 4,
    walls: [],
    body: [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 2, y: 3 },
    ],
    receptors: [],
    membranes: [],
    goal: { kind: 'reach', cell: { x: 3, y: 1 } },
  },
  {
    id: 'teach-2-tip-opens',
    title: 'Only the tip opens',
    objective:
      'Reach the ringed cell behind the red membrane. Only the tail tip on the red receptor can open it.',
    lesson: 'Delayed, tip-only activation',
    width: 4,
    height: 4,
    walls: [{ x: 2, y: 2 }],
    body: [
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 1, y: 3 },
      { x: 2, y: 3 },
    ],
    receptors: [{ marker: 'A', cell: { x: 1, y: 1 } }],
    membranes: [
      { marker: 'A', a: { x: 2, y: 3 }, b: { x: 3, y: 3 } },
      { marker: 'A', a: { x: 3, y: 2 }, b: { x: 3, y: 3 } },
    ],
    goal: { kind: 'reach', cell: { x: 3, y: 3 } },
  },
  {
    id: 'teach-3-dock',
    title: 'Head and tip together',
    objective:
      'Open the red membrane, then enter the egg exactly when the tail tip reaches the dock.',
    lesson: 'Gate crossing plus docking',
    width: 5,
    height: 5,
    walls: [],
    body: [
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 1, y: 3 },
      { x: 1, y: 4 },
    ],
    receptors: [{ marker: 'A', cell: { x: 1, y: 1 } }],
    membranes: [
      { marker: 'A', a: { x: 3, y: 2 }, b: { x: 2, y: 2 } },
    ],
    goal: { kind: 'fusion', egg: { x: 2, y: 2 }, dock: { x: 2, y: 1 } },
  },
];
