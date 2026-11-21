import type { Body, Cell, Direction, Membrane, Puzzle } from '../../shared/puzzle';
import {
  cellKey,
  cellLabel,
  legalDirections,
  openMarkers,
  step,
  tipOf,
} from '../../shared/puzzle';
import { BodySegment, EggFace, SpermHead, TailTip } from './Characters';
import { MARKER_COLORS, lookToward, type EggMood } from '../lib/characters';

const CELL = 64;
const GAP = 2;

type PuzzleBoardProps = {
  puzzle: Puzzle;
  body: Body;
  hintDirection: Direction | null;
  mood: EggMood;
  facing: Direction;
  onPick: (cell: Cell) => void;
};

const centerOf = (cell: Cell) => ({
  x: cell.x * CELL + CELL / 2,
  y: cell.y * CELL + CELL / 2,
});

const FACING_VECTOR: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const PuzzleBoard = ({
  puzzle,
  body,
  hintDirection,
  mood,
  facing,
  onPick,
}: PuzzleBoardProps) => {
  const head = body[0];
  const tip = tipOf(body);
  const open = openMarkers(puzzle, tip);
  const legal = legalDirections(puzzle, body);
  const hintTarget = hintDirection ? step(head, hintDirection) : null;
  const wallKeys = new Set(puzzle.walls.map(cellKey));

  const receptorMarkers = new Map<string, string[]>();
  for (const receptor of puzzle.receptors) {
    const key = cellKey(receptor.cell);
    receptorMarkers.set(key, [
      ...(receptorMarkers.get(key) ?? []),
      receptor.marker,
    ]);
  }

  const path = body
    .map((segment) => {
      const point = centerOf(segment);
      return `${point.x},${point.y}`;
    })
    .join(' ');

  const gateState =
    puzzle.receptors.length === 0
      ? 'no membranes'
      : puzzle.receptors
          .map(
            (receptor) =>
              `${receptor.marker} ${open.includes(receptor.marker) ? 'open' : 'closed'}`
          )
          .join(', ');

  const drawMembrane = (membrane: Membrane) => {
    const a = centerOf(membrane.a);
    const b = centerOf(membrane.b);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const vertical = membrane.a.x !== membrane.b.x;
    const reach = CELL * 0.37;
    const isOpen = open.includes(membrane.marker);
    const color = MARKER_COLORS[membrane.marker];
    // Sit the badge a quarter of the way along the edge so it never lands on
    // the egg or a receptor sharing the cell.
    const badge = { x: a.x + (b.x - a.x) * 0.28, y: a.y + (b.y - a.y) * 0.28 };

    return (
      <g
        key={`${membrane.marker}-${cellKey(membrane.a)}-${cellKey(membrane.b)}`}
        className={isOpen ? 'membrane is-open' : 'membrane is-closed'}
        style={{ color }}
      >
        <line
          className="membrane-bar"
          x1={vertical ? mid.x : mid.x - reach}
          y1={vertical ? mid.y - reach : mid.y}
          x2={vertical ? mid.x : mid.x + reach}
          y2={vertical ? mid.y + reach : mid.y}
        />
        <circle className="membrane-badge" cx={badge.x} cy={badge.y} r={10} />
        <text className="membrane-label" x={badge.x} y={badge.y + 3.5}>
          {membrane.marker}
        </text>
      </g>
    );
  };

  const xAxis = Array.from({ length: puzzle.width }, (_, index) => index);
  const yAxis = Array.from({ length: puzzle.height }, (_, index) => index);

  const headPoint = centerOf(head);
  const eggPoint =
    puzzle.goal.kind === 'fusion' ? centerOf(puzzle.goal.egg) : null;
  const facingVector = FACING_VECTOR[facing];
  const headLook = { x: facingVector.x * 2.2, y: facingVector.y * 2.2 };
  const eggLook = lookToward(eggPoint ?? headPoint, headPoint);
  const tipPoint = centerOf(tip);

  return (
    <svg
      className="board"
      viewBox={`0 0 ${puzzle.width * CELL} ${puzzle.height * CELL}`}
      role="img"
      aria-label={`Chamber ${puzzle.width} by ${puzzle.height}. Head at ${cellLabel(
        head
      )}. Tail tip at ${cellLabel(tip)}. Membranes: ${gateState}.`}
    >
      <defs>
        <linearGradient id="zf-head" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#ffa07a" />
          <stop offset="100%" stopColor="#ff5f8d" />
        </linearGradient>
        <linearGradient id="zf-egg" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#d7fff2" />
          <stop offset="100%" stopColor="#6fdec4" />
        </linearGradient>
        <linearGradient id="zf-dock" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe9a8" />
          <stop offset="100%" stopColor="#ffc861" />
        </linearGradient>
        <radialGradient id="zf-tip" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ffe27a" />
        </radialGradient>
      </defs>

      <g>
        {yAxis.map((y) => (
          <g key={`row-${y}`}>
            {xAxis.map((x) => {
              const cell = { x, y };
              const key = cellKey(cell);
              const solid = wallKeys.has(key);
              return (
                <rect
                  key={key}
                  className={solid ? 'cell cell-wall' : 'cell'}
                  x={x * CELL + GAP}
                  y={y * CELL + GAP}
                  width={CELL - GAP * 2}
                  height={CELL - GAP * 2}
                  rx={solid ? 10 : 8}
                />
              );
            })}
          </g>
        ))}
      </g>

      {yAxis.map((y) => (
        <g key={`features-${y}`}>
          {xAxis.map((x) => {
            const cell = { x, y };
            const key = cellKey(cell);
            const point = centerOf(cell);
            const markers = receptorMarkers.get(key) ?? [];
            const isGoalCell =
              puzzle.goal.kind === 'reach' &&
              puzzle.goal.cell.x === x &&
              puzzle.goal.cell.y === y;
            const isDock =
              puzzle.goal.kind === 'fusion' &&
              puzzle.goal.dock.x === x &&
              puzzle.goal.dock.y === y;
            return (
              <g key={key}>
                {markers.length > 0 && (
                  <>
                    {markers.map((marker, index) => (
                      <g
                        key={marker}
                        className="receptor"
                        style={{
                          color:
                            MARKER_COLORS[
                              marker as keyof typeof MARKER_COLORS
                            ] ?? '#a97bff',
                        }}
                      >
                        <circle
                          className="receptor-ring"
                          cx={point.x + (index - (markers.length - 1) / 2) * 10}
                          cy={point.y + 20}
                          r={7}
                        />
                        <text
                          className="receptor-label"
                          x={point.x + (index - (markers.length - 1) / 2) * 10}
                          y={point.y + 23.5}
                        >
                          {marker}
                        </text>
                      </g>
                    ))}
                    <circle
                      className="receptor-halo"
                      cx={point.x}
                      cy={point.y}
                      r={27}
                      style={{
                        stroke:
                          MARKER_COLORS[
                            markers[0] as keyof typeof MARKER_COLORS
                          ] ?? '#a97bff',
                      }}
                    />
                  </>
                )}
                {isDock && (
                  <g className="dock">
                    <circle
                      className="dock-pad"
                      cx={point.x}
                      cy={point.y}
                      r={19}
                    />
                    <circle
                      className="dock-dot"
                      cx={point.x}
                      cy={point.y}
                      r={4}
                    />
                  </g>
                )}
                {isGoalCell && (
                  <g className="goal">
                    <circle
                      className="goal-ring"
                      cx={point.x}
                      cy={point.y}
                      r={24}
                    />
                    <circle
                      className="goal-dot"
                      cx={point.x}
                      cy={point.y}
                      r={5}
                    />
                  </g>
                )}
              </g>
            );
          })}
        </g>
      ))}

      {puzzle.membranes.map(drawMembrane)}

      {legal.map((direction) => {
        const target = step(head, direction);
        const point = centerOf(target);
        const hinted =
          hintTarget !== null &&
          hintTarget.x === target.x &&
          hintTarget.y === target.y;
        return (
          <circle
            key={`legal-${direction}`}
            className={hinted ? 'legal-dot is-hinted' : 'legal-dot'}
            cx={point.x}
            cy={point.y}
            r={hinted ? 9 : 4}
          />
        );
      })}

      {open.length > 0 && (
        <circle
          className="tip-signal"
          cx={tipPoint.x}
          cy={tipPoint.y}
          r={29}
        />
      )}

      <polyline className="body-line" points={path} />

      <BodySegment x={centerOf(body[1]).x} y={centerOf(body[1]).y} />
      <BodySegment x={centerOf(body[2]).x} y={centerOf(body[2]).y} />

      <TailTip x={tipPoint.x} y={tipPoint.y} ready={open.length > 0} />

      <SpermHead x={headPoint.x} y={headPoint.y} look={headLook} />

      {eggPoint ? (
        <EggFace
          x={eggPoint.x}
          y={eggPoint.y + 1}
          mood={mood}
          look={eggLook}
        />
      ) : null}

      {xAxis.map((x) => (
        <g key={`hit-${x}`}>
          {yAxis.map((y) => (
            <rect
              key={`${x}-${y}`}
              className="cell-hit"
              x={x * CELL}
              y={y * CELL}
              width={CELL}
              height={CELL}
              onClick={() => onPick({ x, y })}
            />
          ))}
        </g>
      ))}
    </svg>
  );
};
