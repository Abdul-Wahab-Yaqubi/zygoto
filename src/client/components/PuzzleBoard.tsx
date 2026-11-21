import type { CSSProperties } from 'react';
import type { Body, Cell, Direction, Marker, Membrane, Puzzle } from '../../shared/puzzle';
import {
  cellKey,
  cellLabel,
  legalDirections,
  openMarkers,
  step,
  tipOf,
} from '../../shared/puzzle';
import { BodySegment, EggFace, SpermHead, TailTip, Zygote } from './Characters';
import {
  MARKER_COLORS,
  lookToward,
  markerName,
  type EggMood,
} from '../lib/characters';

const CELL = 64;
const GAP = 2;

type PuzzleBoardProps = {
  puzzle: Puzzle;
  body: Body;
  hintDirection: Direction | null;
  mood: EggMood;
  facing: Direction;
  onPick: (cell: Cell) => void;
  fusing?: boolean;
  fusionFrom?: Cell | null;
};

const centerOf = (cell: Cell) => ({
  x: cell.x * CELL + CELL / 2,
  y: cell.y * CELL + CELL / 2,
});

/**
 * A trapezoid between two body cells. The width shrinks from the head to the
 * tail, so the four cells read as one plush sperm instead of four beads.
 */
const bandPoints = (a: Cell, b: Cell, widthA: number, widthB: number): string => {
  const pa = centerOf(a);
  const pb = centerOf(b);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const points = [
    { x: pa.x + nx * (widthA / 2), y: pa.y + ny * (widthA / 2) },
    { x: pb.x + nx * (widthB / 2), y: pb.y + ny * (widthB / 2) },
    { x: pb.x - nx * (widthB / 2), y: pb.y - ny * (widthB / 2) },
    { x: pa.x - nx * (widthA / 2), y: pa.y - ny * (widthA / 2) },
  ];
  return points.map((point) => `${point.x},${point.y}`).join(' ');
};

const FACING_VECTOR: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/**
 * Receptors carry no letters. A red / blue / purple gem identifies each one,
 * and the shape gives a second cue for colour-blind players.
 */
const MarkerGem = ({
  marker,
  x,
  y,
  size = 4.2,
}: {
  marker: Marker;
  x: number;
  y: number;
  size?: number;
}) => {
  const color = MARKER_COLORS[marker];
  if (marker === 'B') {
    return (
      <rect
        x={x - size}
        y={y - size}
        width={size * 2}
        height={size * 2}
        transform={`rotate(45 ${x} ${y})`}
        fill={color}
      />
    );
  }
  if (marker === 'C') {
    return (
      <polygon
        points={`${x},${y - size} ${x + size},${y + size * 0.8} ${
          x - size
        },${y + size * 0.8}`}
        fill={color}
      />
    );
  }
  return <circle cx={x} cy={y} r={size} fill={color} />;
};

export const PuzzleBoard = ({
  puzzle,
  body,
  hintDirection,
  mood,
  facing,
  onPick,
  fusing = false,
  fusionFrom = null,
}: PuzzleBoardProps) => {
  const head = body[0];
  const tip = tipOf(body);
  const open = openMarkers(puzzle, tip);
  const legal = legalDirections(puzzle, body);
  const hintTarget = hintDirection ? step(head, hintDirection) : null;
  const wallKeys = new Set(puzzle.walls.map(cellKey));

  const receptorMarkers = new Map<string, Marker[]>();
  for (const receptor of puzzle.receptors) {
    const key = cellKey(receptor.cell);
    receptorMarkers.set(key, [
      ...(receptorMarkers.get(key) ?? []),
      receptor.marker,
    ]);
  }

  const bodyLinks = [
    { a: body[0], b: body[1], wa: 26, wb: 18 },
    { a: body[1], b: body[2], wa: 18, wb: 12 },
    { a: body[2], b: body[3], wa: 12, wb: 8 },
  ];

  const gateState =
    puzzle.receptors.length === 0
      ? 'no membranes'
      : puzzle.receptors
          .map(
            (receptor) =>
              `${markerName(receptor.marker)} ${
                open.includes(receptor.marker) ? 'open' : 'closed'
              }`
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
    // Sit the gem a quarter of the way along the edge so it never lands on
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
        <MarkerGem marker={membrane.marker} x={badge.x} y={badge.y} size={4.2} />
      </g>
    );
  };

  const xAxis = Array.from({ length: puzzle.width }, (_, index) => index);
  const yAxis = Array.from({ length: puzzle.height }, (_, index) => index);

  const headPoint = centerOf(head);
  const fusionStart = fusionFrom ? centerOf(fusionFrom) : headPoint;
  const eggPoint =
    puzzle.goal.kind === 'fusion' ? centerOf(puzzle.goal.egg) : null;
  const facingVector = FACING_VECTOR[facing];
  const headLook = { x: facingVector.x * 2.2, y: facingVector.y * 2.2 };
  const eggLook = lookToward(eggPoint ?? headPoint, headPoint);
  const tipPoint = centerOf(tip);
  const fusionStyle = eggPoint
    ? ({
        '--fx': `${eggPoint.x - fusionStart.x}px`,
        '--fy': `${eggPoint.y - fusionStart.y}px`,
      } as CSSProperties)
    : undefined;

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
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#fff7f1" />
          <stop offset="100%" stopColor="#ffe4dc" />
        </linearGradient>
        <linearGradient id="zf-egg" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#fffafc" />
          <stop offset="100%" stopColor="#ffe9f1" />
        </linearGradient>
        <linearGradient id="zf-dock" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe9a8" />
          <stop offset="100%" stopColor="#ffc861" />
        </linearGradient>
        <radialGradient id="zf-tip" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ffd75e" />
        </radialGradient>
        <radialGradient id="zf-zygote-corona" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0%" stopColor="#e7f8ff" stopOpacity="0.95" />
          <stop offset="70%" stopColor="#9fd4ff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#8bbdff" stopOpacity="0.15" />
        </radialGradient>
        <radialGradient id="zf-zygote-core" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0%" stopColor="#a97bff" />
          <stop offset="55%" stopColor="#7b4bd8" />
          <stop offset="100%" stopColor="#4c25a3" />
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
                    {markers.map((marker, index) => {
                      const gemX =
                        point.x + (index - (markers.length - 1) / 2) * 14;
                      const gemY = point.y + 20;
                      return (
                        <g
                          key={marker}
                          className="receptor"
                          style={{ color: MARKER_COLORS[marker] }}
                        >
                          <circle
                            className="receptor-ring"
                            cx={gemX}
                            cy={gemY}
                            r={8}
                          />
                          <MarkerGem
                            marker={marker}
                            x={gemX}
                            y={gemY}
                            size={3.6}
                          />
                        </g>
                      );
                    })}
                    <circle
                      className="receptor-halo"
                      cx={point.x}
                      cy={point.y}
                      r={27}
                      style={{
                        stroke: MARKER_COLORS[markers[0] ?? 'A'],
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

      {!fusing
        ? legal.map((direction) => {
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
          })
        : null}

      {open.length > 0 && (
        <circle
          className="tip-signal"
          cx={tipPoint.x}
          cy={tipPoint.y}
          r={29}
        />
      )}

      <g className="body-band-group">
        {bodyLinks.map((link, index) => (
          <polygon
            key={`band-${index}`}
            className="body-band"
            points={bandPoints(link.a, link.b, link.wa, link.wb)}
          />
        ))}
      </g>

      <BodySegment x={centerOf(body[1]).x} y={centerOf(body[1]).y} size={9} />
      <BodySegment x={centerOf(body[2]).x} y={centerOf(body[2]).y} size={6} />

      <TailTip x={tipPoint.x} y={tipPoint.y} ready={open.length > 0} />

      {eggPoint ? (
        <g className={fusing ? 'egg-fusing' : undefined}>
          <EggFace
            x={eggPoint.x}
            y={eggPoint.y + 1}
            mood={fusing ? 'happy' : mood}
            look={eggLook}
          />
        </g>
      ) : null}

      {fusing && eggPoint ? (
        <g className="fusion">
          <g transform={`translate(${fusionStart.x} ${fusionStart.y})`}>
            <g className="fusion-head" style={fusionStyle}>
              <SpermHead x={0} y={0} look={{ x: 0, y: 1.5 }} />
            </g>
          </g>
          <g transform={`translate(${eggPoint.x} ${eggPoint.y})`}>
            <g className="fusion-zygote">
              <Zygote r={19} />
            </g>
          </g>
        </g>
      ) : (
        <SpermHead x={headPoint.x} y={headPoint.y} look={headLook} />
      )}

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
