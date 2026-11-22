import type { DriftLevel } from './types.ts';
import { levelFromAscii } from './engine.ts';

export const driftLevels: [DriftLevel, ...DriftLevel[]] = [
  levelFromAscii(
    {
      id: 'current-01',
      title: 'First Current',
      subtitle: 'Two proteins. One wide channel.',
      hint: 'Eat both proteins before you try the channel. A longer body can bridge it.',
    },
    [
      '.........',
      '.........',
      '.........',
      '..@.....X',
      '..@......',
      'ooH......',
      '###...###',
      '.........',
      '.........',
    ]
  ),
  levelFromAscii(
    {
      id: 'current-02',
      title: 'The Long Ledge',
      subtitle: 'A spike channel and a high shelf.',
      hint: 'The channel is too wide at the start. Eat first, then bridge it without touching the spikes.',
    },
    [
      '.........',
      '.........',
      '........X',
      '..@......',
      '..@......',
      'ooH......',
      '###...###',
      '###^^^###',
      '.........',
    ]
  ),
  levelFromAscii(
    {
      id: 'current-03',
      title: 'The Fold',
      subtitle: 'Climb the wall, then fold over the shelf.',
      hint: 'Reach the right wall first. From there, climb until your head is above the shelf, then step across.',
    },
    [
      '.........',
      '.....X...',
      '....###..',
      '..@......',
      '..@......',
      'ooH......',
      '###...###',
      '.........',
      '.........',
    ]
  ),
];
