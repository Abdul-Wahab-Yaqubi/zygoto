import { useId, useRef } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import type {
  Direction,
  DriftLevel,
  DriftState,
  Vec,
} from '../../shared/drift/types';
import { driftTheme, type DriftTheme } from './theme';

type BoardProps = {
  level: DriftLevel;
  body: readonly Vec[];
  fruits: readonly Vec[];
  dead: DriftState['dead'];
  won: boolean;
  direction: Direction;
  onSwipe?: (direction: Direction) => void;
  theme?: DriftTheme;
};

const cellCenter = (cell: Vec): Vec => ({ x: cell.x + 0.5, y: cell.y + 0.5 });

const bodyColor = (theme: DriftTheme, ratio: number): string => {
  if (ratio < 0.45) return theme.creature.bodyStart;
  if (ratio < 0.78) return theme.creature.bodyMid;
  return theme.creature.bodyEnd;
};

const directionAngle: Record<Direction, number> = {
  right: 0,
  down: 90,
  left: 180,
  up: -90,
};

const Protein = ({
  cell,
  index,
  theme,
}: {
  cell: Vec;
  index: number;
  theme: DriftTheme;
}) => {
  const { x, y } = cellCenter(cell);
  return (
    <g transform={`translate(${x} ${y})`}>
      <g
        className="drift-protein"
        style={{ '--protein-delay': `${(index % 4) * -0.7}s` } as CSSProperties}
      >
        <circle r="0.44" fill={theme.protein.halo} opacity="0.12" />
        <circle r="0.31" fill={theme.protein.halo} opacity="0.18" />
        <circle r="0.185" fill={theme.protein.core} />
        <circle r="0.145" fill={theme.protein.light} opacity="0.92" />
        <circle cx="-0.055" cy="-0.06" r="0.052" fill="#fffdf2" opacity="0.9" />
        <path
          d="M 0.04 -0.2 C 0.14 -0.32 0.24 -0.3 0.25 -0.19 C 0.15 -0.18 0.09 -0.13 0.05 -0.09 Z"
          fill={theme.protein.leaf}
        />
        <circle cx="0.2" cy="0.14" r="0.035" fill={theme.protein.core} opacity="0.85" />
        <circle cx="-0.18" cy="0.16" r="0.026" fill={theme.protein.core} opacity="0.7" />
      </g>
    </g>
  );
};

const Egg = ({
  cell,
  active,
  won,
  theme,
  uid,
}: {
  cell: Vec;
  active: boolean;
  won: boolean;
  theme: DriftTheme;
  uid: string;
}) => {
  const { x, y } = cellCenter(cell);
  return (
    <g transform={`translate(${x} ${y})`}>
      <g
        className={`drift-egg${active ? ' is-awake' : ''}${won ? ' is-formed' : ''}`}
      >
      <circle r="0.72" fill={`url(#${uid}-egg-glow)`} opacity={active ? 0.75 : 0.16} />
      <g className="drift-egg-rings">
        <circle
          className="drift-egg-ring"
          r="0.52"
          fill="none"
          stroke={active ? theme.egg.glow : theme.egg.dormant}
          strokeWidth="0.018"
          strokeDasharray={active ? '0.08 0.12' : '0.045 0.11'}
          opacity={active ? 0.9 : 0.5}
        />
        <circle
          className="drift-egg-ring drift-egg-ring-b"
          r="0.63"
          fill="none"
          stroke={active ? theme.egg.glow : theme.egg.dormant}
          strokeWidth="0.012"
          strokeDasharray="0.02 0.16"
          opacity={active ? 0.5 : 0.25}
        />
      </g>
      <circle
        r="0.35"
        fill={active ? theme.egg.shell : theme.egg.dormant}
        stroke={active ? theme.egg.shellShade : theme.terrain.base}
        strokeWidth="0.02"
      />
      <circle
        cx="0.03"
        cy="0.035"
        r="0.215"
        fill={active ? theme.egg.yolk : theme.terrain.top}
        opacity={active ? 0.95 : 0.6}
      />
      <ellipse
        cx="-0.08"
        cy="-0.1"
        rx="0.11"
        ry="0.06"
        fill="#fffdf6"
        opacity={active ? 0.8 : 0.25}
        transform="rotate(-28 -0.08 -0.1)"
      />
      {active ? (
        <g className="drift-egg-spark">
          <circle cx="0.34" cy="-0.3" r="0.022" fill={theme.egg.glow} />
          <circle cx="-0.38" cy="0.16" r="0.016" fill={theme.egg.glow} />
          <circle cx="0.2" cy="0.4" r="0.013" fill={theme.egg.glow} />
        </g>
      ) : null}
      </g>
    </g>
  );
};

export const DriftBoard = ({
  level,
  body,
  fruits,
  dead,
  won,
  direction,
  onSwipe,
  theme = driftTheme,
}: BoardProps) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const start = useRef<{ x: number; y: number } | null>(null);
  const points = body.map(cellCenter);
  const head = points[0] ?? { x: 0, y: 0 };
  const wallSet = new Set(level.walls.map((cell) => `${cell.x},${cell.y}`));
  const active = fruits.length === 0;

  const finishSwipe = (event: PointerEvent<SVGSVGElement>) => {
    if (!onSwipe || !start.current) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    start.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      onSwipe(dx > 0 ? 'right' : 'left');
    } else {
      onSwipe(dy > 0 ? 'down' : 'up');
    }
  };

  return (
    <svg
      className={`drift-board${dead ? ' is-dead' : ''}${won ? ' is-won' : ''}`}
      viewBox={`0 0 ${level.width} ${level.height}`}
      role="img"
      aria-label={`${level.title}. ${fruits.length} proteins left. ${
        active ? 'The egg is open.' : 'The egg is still shut.'
      }`}
      onPointerDown={(event) => {
        if (!onSwipe) return;
        start.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerUp={finishSwipe}
      onPointerCancel={() => {
        start.current = null;
      }}
    >
      <defs>
        <radialGradient id={`${uid}-water`} cx="50%" cy="28%" r="78%">
          <stop offset="0%" stopColor={theme.scene.skyMid} stopOpacity="0.55" />
          <stop offset="100%" stopColor={theme.scene.skyLow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-terrain`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={theme.terrain.top} />
          <stop offset="36%" stopColor={theme.terrain.base} />
          <stop offset="100%" stopColor={theme.terrain.deep} />
        </linearGradient>
        <linearGradient id={`${uid}-top`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={theme.terrain.topLight} stopOpacity="0.75" />
          <stop offset="55%" stopColor={theme.terrain.topLight} />
          <stop offset="100%" stopColor={theme.terrain.topLight} stopOpacity="0.6" />
        </linearGradient>
        <radialGradient id={`${uid}-egg-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={theme.egg.glow} stopOpacity="0.9" />
          <stop offset="45%" stopColor={theme.egg.yolk} stopOpacity="0.28" />
          <stop offset="100%" stopColor={theme.egg.yolk} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-head`} cx="38%" cy="28%" r="78%">
          <stop offset="0%" stopColor={theme.creature.headLight} />
          <stop offset="55%" stopColor={theme.creature.head} />
          <stop offset="100%" stopColor={theme.creature.bodyStart} />
        </radialGradient>
        <filter id={`${uid}-soft`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="0.07" />
        </filter>
        <filter id={`${uid}-glow`} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="0.055" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect
        width={level.width}
        height={level.height}
        fill={`url(#${uid}-water)`}
        opacity="0.9"
      />

      <g className="drift-currents" opacity="0.18">
        <path d={`M -0.2 ${level.height * 0.22} C ${level.width * 0.3} ${
          level.height * 0.16
        }, ${level.width * 0.6} ${level.height * 0.3}, ${level.width + 0.3} ${
          level.height * 0.2
        }`} />
        <path d={`M -0.2 ${level.height * 0.66} C ${level.width * 0.35} ${
          level.height * 0.6
        }, ${level.width * 0.64} ${level.height * 0.74}, ${level.width + 0.3} ${
          level.height * 0.62
        }`} />
        <path d={`M -0.2 ${level.height * 0.86} C ${level.width * 0.4} ${
          level.height * 0.8
        }, ${level.width * 0.6} ${level.height * 0.92}, ${level.width + 0.3} ${
          level.height * 0.84
        }`} />
      </g>

      <g className="drift-terrain">
        {level.walls.map((cell) => {
          const above = wallSet.has(`${cell.x},${cell.y - 1}`);
          const below = wallSet.has(`${cell.x},${cell.y + 1}`);
          const pore = (cell.x * 7 + cell.y * 11) % 6 === 0;
          return (
            <g key={`w-${cell.x}-${cell.y}`}>
              <rect
                x={cell.x - 0.005}
                y={cell.y - 0.005}
                width="1.01"
                height="1.01"
                rx="0.16"
                fill={`url(#${uid}-terrain)`}
              />
              {!above ? (
                <>
                  <rect
                    x={cell.x + 0.035}
                    y={cell.y + 0.016}
                    width="0.93"
                    height="0.135"
                    rx="0.067"
                    fill={`url(#${uid}-top)`}
                  />
                  <circle
                    cx={cell.x + 0.22}
                    cy={cell.y + 0.055}
                    r="0.055"
                    fill={theme.terrain.topLight}
                    opacity="0.9"
                  />
                  <circle
                    cx={cell.x + 0.62}
                    cy={cell.y + 0.07}
                    r="0.04"
                    fill={theme.terrain.topLight}
                    opacity="0.75"
                  />
                  <path
                    d={`M ${cell.x + 0.76} ${cell.y + 0.02} q 0.05 -0.075 0.1 -0.01`}
                    stroke={theme.terrain.topLight}
                    strokeWidth="0.022"
                    fill="none"
                    opacity="0.65"
                  />
                </>
              ) : null}
              {!below ? (
                <rect
                  x={cell.x + 0.04}
                  y={cell.y + 0.88}
                  width="0.92"
                  height="0.1"
                  rx="0.05"
                  fill={theme.terrain.shadow}
                  opacity="0.55"
                />
              ) : null}
              {pore ? (
                <>
                  <circle
                    cx={cell.x + 0.31}
                    cy={cell.y + 0.55}
                    r="0.035"
                    fill={theme.terrain.pore}
                    opacity="0.6"
                  />
                  <circle
                    cx={cell.x + 0.66}
                    cy={cell.y + 0.71}
                    r="0.026"
                    fill={theme.terrain.pore}
                    opacity="0.45"
                  />
                </>
              ) : null}
            </g>
          );
        })}
      </g>

      <g className="drift-spikes">
        {level.spikes.map((cell) => (
          <g key={`s-${cell.x}-${cell.y}`} transform={`translate(${cell.x} ${cell.y})`}>
            <>
              <rect
                  x="0.04"
                  y="0.78"
                  width="0.92"
                  height="0.2"
                  rx="0.08"
                  fill={theme.spike.base}
                />
                {[0.2, 0.5, 0.8].map((x, index) => (
                  <path
                    key={x}
                    d={`M ${x - 0.12} 0.8 L ${x} ${0.25 + index * 0.06} L ${
                      x + 0.12
                    } 0.8 Z`}
                    fill={theme.spike.tip}
                    opacity="0.9"
                  />
                ))}
            </>
          </g>
        ))}
      </g>

      <Egg cell={level.exit} active={active} won={won} theme={theme} uid={uid} />

      {fruits.map((fruit, index) => (
        <Protein
          key={`p-${fruit.x}-${fruit.y}`}
          cell={fruit}
          index={index}
          theme={theme}
        />
      ))}

      <g className="drift-creature">
        {points.slice(0, -1).map((point, index) => {
          const next = points[index + 1];
          if (!next) return null;
          const mx = (point.x + next.x) / 2;
          const my = (point.y + next.y) / 2;
          const angle = (Math.atan2(next.y - point.y, next.x - point.x) * 180) / Math.PI;
          const ratio = index / Math.max(points.length - 1, 1);
          const width = (0.7 - ratio * 0.28) * 0.94;
          return (
            <g
              key={`c-${index}`}
              className="drift-link"
              style={{
                transform: `translate(${mx}px, ${my}px) rotate(${angle}deg)`,
              }}
            >
              <rect
                x="-0.56"
                y={-width / 2}
                width="1.12"
                height={width}
                rx={width / 2}
                fill={bodyColor(theme, index / Math.max(points.length, 1))}
              />
            </g>
          );
        })}

        {points.map((point, index) => {
          if (index === 0) return null;
          const ratio = index / Math.max(points.length - 1, 1);
          const radius = 0.34 - ratio * 0.135;
          return (
            <g
              key={`seg-${index}`}
              className="drift-seg"
              style={{ transform: `translate(${point.x}px, ${point.y}px)` }}
            >
              <circle
                r={radius}
                fill={bodyColor(theme, ratio)}
                stroke={theme.creature.ridge}
                strokeWidth="0.015"
                strokeOpacity="0.35"
              />
              <circle
                cx={-radius * 0.2}
                cy={-radius * 0.22}
                r={radius * 0.42}
                fill={theme.creature.headLight}
                opacity="0.2"
              />
            </g>
          );
        })}

        <g
          className="drift-head"
          style={{ transform: `translate(${head.x}px, ${head.y}px)` }}
        >
          <g
            className="drift-fin"
            style={{ transform: `rotate(${directionAngle[direction] + 180}deg)` }}
          >
            <path
              d="M -0.28 0 C -0.52 -0.22 -0.52 0.22 -0.28 0 Z"
              fill={theme.creature.ridge}
              opacity="0.75"
            />
          </g>
          <circle
            r="0.49"
            fill={theme.creature.glow}
            opacity="0.16"
            filter={`url(#${uid}-soft)`}
          />
          <circle
            r="0.445"
            fill={`url(#${uid}-head)`}
            stroke={theme.creature.ridge}
            strokeWidth="0.025"
          />
          <ellipse
            cx="-0.13"
            cy="-0.16"
            rx="0.16"
            ry="0.09"
            fill="#ffffff"
            opacity="0.42"
            transform="rotate(-24 -0.13 -0.16)"
          />
          <g className="drift-face">
            <ellipse cx="-0.13" cy="0.015" rx="0.055" ry="0.068" fill={theme.creature.eye} />
            <ellipse cx="0.13" cy="0.015" rx="0.055" ry="0.068" fill={theme.creature.eye} />
            <circle cx="-0.115" cy="0.035" r="0.018" fill="#ffffff" />
            <circle cx="0.145" cy="0.035" r="0.018" fill="#ffffff" />
            <path
              d="M -0.075 0.19 Q 0 0.255 0.075 0.19"
              fill="none"
              stroke={theme.creature.eye}
              strokeWidth="0.028"
              strokeLinecap="round"
            />
            <circle cx="-0.3" cy="0.13" r="0.055" fill={theme.creature.cheek} opacity="0.55" />
            <circle cx="0.3" cy="0.13" r="0.055" fill={theme.creature.cheek} opacity="0.55" />
          </g>
        </g>
      </g>

      {won ? (
        <g className="drift-win-ripple" transform={`translate(${head.x} ${head.y})`}>
          <circle r="0.5" />
          <circle r="0.75" />
        </g>
      ) : null}
    </svg>
  );
};
