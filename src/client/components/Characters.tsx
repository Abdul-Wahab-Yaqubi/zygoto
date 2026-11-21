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
      rx={17.5}
      ry={15.5}
      strokeWidth={2.2}
    />
    <ellipse className="sperm-head-shine" cx={-6} cy={-7} rx={7.4} ry={4.4} />
    <ellipse cx={-5.6} cy={-2.4} rx={3.4} ry={4.3} className="sperm-eye" />
    <ellipse cx={5.6} cy={-2.4} rx={3.4} ry={4.3} className="sperm-eye" />
    <circle cx={-6.6 + look.x * 0.5} cy={-3.6 + look.y * 0.5} r={1.25} className="sperm-glint" />
    <circle cx={4.6 + look.x * 0.5} cy={-3.6 + look.y * 0.5} r={1.25} className="sperm-glint" />
    <circle cx={-11.6} cy={4.6} r={3.4} className="sperm-blush" />
    <circle cx={11.6} cy={4.6} r={3.4} className="sperm-blush" />
    <path d="M -4 6.6 Q 0 10 4 6.6" className="sperm-smile" />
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
export const TailTip = ({ x, y, ready }: { x: number; y: number; ready: boolean }) => (
  <g
    transform={`translate(${x} ${y})`}
    className={ready ? 'tail-tip is-ready' : 'tail-tip'}
  >
    {ready ? <circle r={19} className="tip-glow" /> : null}
    <circle r={ready ? 9 : 7.5} className="tail-tip-shell" />
    <circle r={3} className="tail-tip-core" />
    {ready ? (
      <g className="tip-sparkles">
        <circle cx={13} cy={-11} r={1.8} />
        <circle cx={-13} cy={-8} r={1.3} />
        <circle cx={10} cy={12} r={1.2} />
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
      <circle className="egg-shell" r={26} />
      <ellipse className="egg-shine" cx={-8} cy={-12} rx={8.5} ry={5} />
      <g className="egg-freckles">
        <circle cx={-16} cy={-14} r={1.5} />
        <circle cx={17} cy={-9} r={1.3} />
        <circle cx={11} cy={18} r={1.4} />
        <circle cx={-12} cy={17} r={1.2} />
        <circle cx={21} cy={5} r={1} />
      </g>
      <circle cx={-14} cy={8} r={5.2} className="egg-blush" />
      <circle cx={14} cy={8} r={5.2} className="egg-blush" />

      {mood === 'happy' ? (
        <>
          <path d="M -13 -4 q 5 -6 10 0" className="egg-eye-line" />
          <path d="M 3 -4 q 5 -6 10 0" className="egg-eye-line" />
        </>
      ) : (
        <>
          <ellipse cx={-7.5} cy={-3} rx={4.5} ry={5.4} className="egg-eye" />
          <ellipse cx={7.5} cy={-3} rx={4.5} ry={5.4} className="egg-eye" />
          <circle
            cx={-8.4 + look.x * 0.6}
            cy={-4.4 + look.y * 0.6}
            r={1.55}
            className="egg-glint"
          />
          <circle
            cx={6.6 + look.x * 0.6}
            cy={-4.4 + look.y * 0.6}
            r={1.55}
            className="egg-glint"
          />
        </>
      )}

      {mood === 'blocked' ? (
        <>
          <path d="M -13 -12 l 7 4" className="egg-brow" />
          <path d="M 13 -12 l -7 4" className="egg-brow" />
          <path d="M -5 10 q 2.5 -3 5 0 q 2.5 3 5 0" className="egg-mouth" />
          <path d="M 19 -14 q 4 6 0 9 q -4 -3 0 -9 z" className="egg-sweat" />
        </>
      ) : null}
      {mood === 'waiting' ? (
        <ellipse cx={0} cy={10.5} rx={3.6} ry={4.6} className="egg-mouth-open" />
      ) : null}
      {mood === 'idle' ? (
        <path d="M -4 8 q 4 4 8 0" className="egg-mouth" />
      ) : null}
      {mood === 'happy' ? (
        <>
          <path d="M -7 7 q 7 9 14 0" className="egg-mouth" />
          <path
            d="M 25 -19 q 6 -2 6 4 q 0 5 -6 4 q -5 -4 0 -8 z"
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
