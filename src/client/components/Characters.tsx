import type { EggMood, Look } from '../lib/characters';

/**
 * Small vector characters for the board. Everything is drawn in cell units
 * (the board is a 64px grid) so it scales with the SVG and stays crisp.
 */

export const SpermHead = ({
  x,
  y,
  look,
}: {
  x: number;
  y: number;
  look: Look;
}) => (
  <g transform={`translate(${x} ${y})`} className="sperm-head">
    <ellipse
      className="sperm-head-shell"
      rx={18}
      ry={16}
      strokeWidth={2.2}
    />
    <ellipse className="sperm-head-shine" cx={-6} cy={-7} rx={7.6} ry={4.4} />
    <ellipse cx={-6.2} cy={-2.4} rx={3.7} ry={4.6} className="sperm-eye" />
    <ellipse cx={6.2} cy={-2.4} rx={3.7} ry={4.6} className="sperm-eye" />
    <circle cx={-7.3 + look.x * 0.5} cy={-3.7 + look.y * 0.5} r={1.35} className="sperm-glint" />
    <circle cx={5.1 + look.x * 0.5} cy={-3.7 + look.y * 0.5} r={1.35} className="sperm-glint" />
    <circle cx={-12.8} cy={5} r={3.7} className="sperm-blush" />
    <circle cx={12.8} cy={5} r={3.7} className="sperm-blush" />
    <path d="M -4.2 7 Q 0 10.6 4.2 7" className="sperm-smile" />
  </g>
);

/** One of the two middle body cells. Each one is smaller than the last. */
export const BodySegment = ({
  x,
  y,
  size,
}: {
  x: number;
  y: number;
  size: number;
}) => (
  <g transform={`translate(${x} ${y})`} className="body-segment-group">
    <circle className="body-segment" r={size} />
    <ellipse
      className="body-segment-shine"
      cx={-size * 0.32}
      cy={-size * 0.42}
      rx={size * 0.34}
      ry={size * 0.22}
    />
  </g>
);

/** The tail tip: the key. It glows while it stands on a receptor. */
export const TailTip = ({
  x,
  y,
  ready,
  markerColor,
  targeted = false,
}: {
  x: number;
  y: number;
  ready: boolean;
  markerColor?: string;
  targeted?: boolean;
}) => (
  <g
    transform={`translate(${x} ${y})`}
    className={`tail-tip${ready ? ' is-ready' : ''}${targeted ? ' is-targeted' : ''}`}
    style={markerColor ? { color: markerColor } : undefined}
  >
    <circle r={ready ? 23 : 14} className="tip-glow" />
    <circle r={5.5} className="tail-tip-shell" />
    <circle r={2.4} className="tail-tip-core" />
    {ready ? (
      <g className="tip-sparkles">
        <circle cx={12} cy={-10} r={1.8} />
        <circle cx={-12} cy={-7} r={1.3} />
        <circle cx={9} cy={11} r={1.2} />
      </g>
    ) : null}
  </g>
);

/**
 * The egg. A round, soft white ball with pink cheeks. Eyes track the head; the
 * face changes when a membrane is open, when a move is refused, and on fusion.
 */
export const EggFace = ({
  x,
  y,
  mood,
  look,
}: {
  x: number;
  y: number;
  mood: EggMood;
  look: Look;
}) => (
  <g transform={`translate(${x} ${y})`} className={`egg egg-${mood}`}>
    <g className="egg-bob">
      {mood === 'happy' ? (
        <g className="egg-sparkles">
          <path d="M -33 -23 l 3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3 z" />
          <path d="M 30 -26 l 2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z" />
          <circle cx={34} cy={10} r={2.2} />
          <circle cx={-35} cy={7} r={1.9} />
        </g>
      ) : null}
      <circle className="egg-shell" r={29} />
      <ellipse className="egg-shine" cx={-9} cy={-13} rx={9.4} ry={5.6} />
      <g className="egg-freckles">
        <circle cx={-17} cy={-15} r={1.6} />
        <circle cx={18} cy={-10} r={1.4} />
        <circle cx={12} cy={19} r={1.5} />
        <circle cx={-13} cy={18} r={1.3} />
        <circle cx={22} cy={5} r={1.1} />
      </g>
      <circle cx={-15.5} cy={9} r={5.8} className="egg-blush" />
      <circle cx={15.5} cy={9} r={5.8} className="egg-blush" />

      {mood === 'happy' ? (
        <>
          <path d="M -14 -4 q 5.5 -6.5 11 0" className="egg-eye-line" />
          <path d="M 3 -4 q 5.5 -6.5 11 0" className="egg-eye-line" />
        </>
      ) : (
        <>
          <ellipse cx={-8} cy={-3.2} rx={4.9} ry={5.9} className="egg-eye" />
          <ellipse cx={8} cy={-3.2} rx={4.9} ry={5.9} className="egg-eye" />
          <circle
            cx={-9 + look.x * 0.6}
            cy={-4.7 + look.y * 0.6}
            r={1.7}
            className="egg-glint"
          />
          <circle
            cx={7 + look.x * 0.6}
            cy={-4.7 + look.y * 0.6}
            r={1.7}
            className="egg-glint"
          />
        </>
      )}

      {mood === 'blocked' ? (
        <>
          <path d="M -14 -13 l 7.5 4.2" className="egg-brow" />
          <path d="M 14 -13 l -7.5 4.2" className="egg-brow" />
          <path d="M -5.5 11 q 2.75 -3.2 5.5 0 q 2.75 3.2 5.5 0" className="egg-mouth" />
          <path d="M 20 -15 q 4.2 6.4 0 9.6 q -4.2 -3.2 0 -9.6 z" className="egg-sweat" />
        </>
      ) : null}
      {mood === 'waiting' ? (
        <ellipse cx={0} cy={11} rx={3.9} ry={5} className="egg-mouth-open" />
      ) : null}
      {mood === 'idle' ? (
        <path d="M -4.5 8.5 q 4.5 4.4 9 0" className="egg-mouth" />
      ) : null}
      {mood === 'happy' ? (
        <>
          <path d="M -7.5 7.5 q 7.5 9.5 15 0" className="egg-mouth" />
          <path
            d="M 27 -20 q 6.4 -2 6.4 4.2 q 0 5.2 -6.4 4.2 q -5.2 -4.2 0 -8.4 z"
            className="egg-heart"
          />
        </>
      ) : null}
    </g>
  </g>
);

/**
 * A formed zygote: a deep purple core inside a pale blue corona, matching the
 * reference art. Used by the fusion animation and the streak week.
 */
export const Zygote = ({
  x = 0,
  y = 0,
  r = 18,
  className = '',
}: {
  x?: number;
  y?: number;
  r?: number;
  className?: string;
}) => (
  <g
    transform={`translate(${x} ${y})`}
    className={`zygote ${className}`.trim()}
  >
    <circle className="zygote-corona-glow" r={r * 1.62} />
    <circle className="zygote-corona" r={r * 1.42} />
    <circle className="zygote-core" r={r} />
    <g className="zygote-texture">
      <circle cx={-r * 0.34} cy={-r * 0.32} r={r * 0.18} />
      <circle cx={r * 0.28} cy={-r * 0.42} r={r * 0.12} />
      <circle cx={r * 0.42} cy={r * 0.18} r={r * 0.16} />
      <circle cx={-r * 0.12} cy={r * 0.46} r={r * 0.11} />
      <circle cx={-r * 0.5} cy={r * 0.08} r={r * 0.09} />
      <circle cx={r * 0.05} cy={-r * 0.05} r={r * 0.08} />
    </g>
    <ellipse
      className="zygote-shine"
      cx={-r * 0.34}
      cy={-r * 0.42}
      rx={r * 0.34}
      ry={r * 0.2}
    />
    <circle className="zygote-dot" cx={r * 1.32} cy={-r * 0.9} r={r * 0.09} />
    <circle className="zygote-dot" cx={-r * 1.24} cy={r * 0.72} r={r * 0.07} />
  </g>
);

/** Small standalone zygote for the header and result streak cells. */
export const ZygoteMark = ({ className = '' }: { className?: string }) => (
  <svg
    className={`zygote-mark ${className}`.trim()}
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <circle className="zygote-corona-glow" cx={12} cy={12} r={10.4} />
    <circle className="zygote-corona" cx={12} cy={12} r={9.2} />
    <circle className="zygote-core" cx={12} cy={12} r={6.3} />
    <g className="zygote-texture">
      <circle cx={9.8} cy={9.6} r={1.1} />
      <circle cx={14.1} cy={10.2} r={0.8} />
      <circle cx={14.4} cy={13.6} r={1} />
      <circle cx={10.4} cy={14.6} r={0.7} />
    </g>
    <ellipse className="zygote-shine" cx={9.7} cy={9.3} rx={2.2} ry={1.2} />
  </svg>
);
