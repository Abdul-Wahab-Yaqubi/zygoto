import type { Body, Cell, Direction, Membrane, Puzzle } from '../../shared/puzzle';
import {
  cellKey,
  cellLabel,
  legalDirections,
  openMarkers,
  step,
  tipOf,
} from '../../shared/puzzle';

const CELL = 64;
const SEGMENT = 26;

type PuzzleBoardProps = {
  puzzle: Puzzle;
  body: Body;
  hintDirection: Direction | null;
  onPick: (cell: Cell) => void;
};

const centerOf = (cell: Cell) => ({
  x: cell.x * CELL + CELL / 2,
  y: cell.y * CELL + CELL / 2,
});

export const PuzzleBoard = ({
  puzzle,
  body,
  hintDirection,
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
    const reach = CELL * 0.36;
    const isOpen = open.includes(membrane.marker);

    return (
      <g
        key={`${membrane.marker}-${cellKey(membrane.a)}-${cellKey(membrane.b)}`}
        className={isOpen ? 'membrane is-open' : 'membrane is-closed'}
      >
        <line
          className="membrane-bar"
          x1={vertical ? mid.x : mid.x - reach}
          y1={vertical ? mid.y - reach : mid.y}
          x2={vertical ? mid.x : mid.x + reach}
          y2={vertical ? mid.y + reach : mid.y}
        />
        <circle className="membrane-badge" cx={mid.x} cy={mid.y} r={9} />
        <text className="membrane-label" x={mid.x} y={mid.y + 3.5}>
          {membrane.marker}
        </text>
      </g>
    );
  };

  const xAxis = Array.from({ length: puzzle.width }, (_, index) => index);
  const yAxis = Array.from({ length: puzzle.height }, (_, index) => index);

  return (
    <svg
      className="board"
      viewBox={`0 0 ${puzzle.width * CELL} ${puzzle.height * CELL}`}
      role="img"
      aria-label={`Chamber ${puzzle.width} by ${puzzle.height}. Head at ${cellLabel(
        head
      )}. Tail tip at ${cellLabel(tip)}. Membranes: ${gateState}.`}
    >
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
                  x={x * CELL}
                  y={y * CELL}
                  width={CELL}
                  height={CELL}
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
            const isEgg =
              puzzle.goal.kind === 'fusion' &&
              puzzle.goal.egg.x === x &&
              puzzle.goal.egg.y === y;
            const isDock =
              puzzle.goal.kind === 'fusion' &&
              puzzle.goal.dock.x === x &&
              puzzle.goal.dock.y === y;
            return (
              <g key={key}>
                {markers.length > 0 && (
                  <>
                    <circle
                      className="receptor-ring"
                      cx={point.x}
                      cy={point.y}
                      r={24}
                    />
                    <text
                      className="receptor-label"
                      x={point.x - 24}
                      y={point.y - 17}
                    >
                      {markers.join('')}
                    </text>
                  </>
                )}
                {isEgg && (
                  <>
                    <circle
                      className="egg-ring"
                      cx={point.x}
                      cy={point.y}
                      r={25}
                    />
                    <circle
                      className="egg-core"
                      cx={point.x}
                      cy={point.y}
                      r={13}
                    />
                  </>
                )}
                {isDock && (
                  <>
                    <rect
                      className="dock-frame"
                      x={point.x - 18}
                      y={point.y - 18}
                      width={36}
                      height={36}
                      rx={8}
                    />
                    <circle
                      className="dock-dot"
                      cx={point.x}
                      cy={point.y}
                      r={4}
                    />
                  </>
                )}
                {isGoalCell && (
                  <>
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
                  </>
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
        const hinted = hintTarget !== null && hintTarget.x === target.x && hintTarget.y === target.y;
        return (
          <circle
            key={`legal-${direction}`}
            className={hinted ? 'legal-dot is-hinted' : 'legal-dot'}
            cx={point.x}
            cy={point.y}
            r={hinted ? 9 : 5}
          />
        );
      })}

      <polyline className="body-line" points={path} />

      {[body[1], body[2]].map((segment, index) => {
        const point = centerOf(segment);
        return (
          <rect
            key={`segment-${index}`}
            className="body-segment"
            x={point.x - SEGMENT / 2}
            y={point.y - SEGMENT / 2}
            width={SEGMENT}
            height={SEGMENT}
            rx={8}
          />
        );
      })}

      {open.length > 0 && (
        <circle
          className="tip-signal"
          cx={centerOf(tip).x}
          cy={centerOf(tip).y}
          r={27}
        />
      )}

      <g
        className="tip"
        transform={`translate(${centerOf(tip).x} ${centerOf(tip).y}) rotate(45)`}
      >
        <rect x={-12} y={-12} width={24} height={24} rx={4} />
        <circle className="tip-core" r={3.5} />
      </g>

      <circle
        className="head"
        cx={centerOf(head).x}
        cy={centerOf(head).y}
        r={18}
      />
      <circle
        className="head-eye"
        cx={centerOf(head).x + 6}
        cy={centerOf(head).y - 6}
        r={4.5}
      />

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
