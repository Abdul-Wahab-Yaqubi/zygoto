import type { DriftLevel } from './types.ts';
import { levelFromAscii } from './engine.ts';

export const driftLevels: [DriftLevel, ...DriftLevel[]] = [
  levelFromAscii(
    {
      id: 'tissue-01',
      title: 'First Crossing',
      subtitle: 'Two proteins and one wide channel.',
      hint: 'Collect both proteins before crossing. Your longer tail can bridge the gap.',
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
      id: 'tissue-02',
      title: 'Acid Below',
      subtitle: 'A narrow passage over glowing acid.',
      hint: 'Grow before crossing. Keep your body above the acid and climb the far wall to the ovum.',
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
      id: 'tissue-03',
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
  levelFromAscii(
    {
      id: 'tissue-04',
      title: 'Second Bank',
      subtitle: 'A protein waits beyond the acid.',
      hint: 'The first proteins are enough to bridge the gap. Reach the far ledge before collecting the last one.',
    },
    [
      '.........',
      '........X',
      '.........',
      '......@..',
      '..@......',
      'ooH......',
      '###...###',
      '...^^^...',
      '.........',
    ]
  ),
  levelFromAscii(
    {
      id: 'tissue-05',
      title: 'The Ovum Gate',
      subtitle: 'Three proteins. One last crossing.',
      hint: 'Use the lower ledge to gather length. Your tail can hold you over the acid while you climb to the egg.',
    },
    [
      '.........',
      '........X',
      '.........',
      '..@......',
      '..@....@.',
      'ooH......',
      '###...###',
      '###^^^###',
      '.........',
    ]
  ),
];
