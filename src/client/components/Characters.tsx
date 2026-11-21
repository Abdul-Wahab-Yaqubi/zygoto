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
      rx={19}
      ry={17.5}
      strokeWidth={2.5}
    />
    <ellipse cx={-6.5} cy={-4} rx={5.6} ry={6.6} className="sperm-eye" />
    <ellipse cx={6.5} cy={-4} rx={5.6} ry={6.6} className="sperm-eye" />
    <circle cx={-6.5 + look.x} cy={-4 + look.y} r={3} className="sperm-pupil" />
    <circle cx={6.5 + look.x} cy={-4 + look.y} r={3} className="sperm-pupil" />
    <circle cx={-13} cy={4} r={3.2} className="sperm-blush" />
    <circle cx={13} cy={4} r={3.2} className="sperm-blush" />
    <path d="M -4.5 6.5 Q 0 10 4.5 6.5" className="sperm-smile" />
  </g>
);

/** One of the two middle body cells. A sleepy little passenger. */
export const BodySegment = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect
      className="body-segment"
      x={-14}
      y={-14}
      width={28}
      height={28}
      rx={11}
    />
    <path d="M -6 -2 q 3 -3.5 6 0" className="segment-eye" />
    <path d="M 1 -2 q 3 -3.5 6 0" className="segment-eye" />
  </g>
);

/** The tail tip: the key. Glows while it stands on a receptor. */
export const TailTip = ({ x, y, ready }: { x: number; y: number; ready: boolean }) => (
  <g
    transform={`translate(${x} ${y})`}
    className={ready ? 'tail-tip is-ready' : 'tail-tip'}
  >
    {ready ? <circle r={24} className="tip-glow" /> : null}
    <rect
      className="tail-tip-shell"
      x={-12}
      y={-12}
      width={24}
      height={24}
      rx={6}
      transform="rotate(45)"
    />
    <circle cx={-3.2} cy={-1.5} r={1.7} className="tip-eye" />
    <circle cx={3.2} cy={-1.5} r={1.7} className="tip-eye" />
    <path d="M -2.6 2.6 Q 0 4.6 2.6 2.6" className="tip-smile" />
  </g>
);

/**
 * The egg. Eyes track the head; the face changes when a membrane is open, when
 * a move is refused, and when the zygote forms.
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
          <path d="M -30 -22 l 3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3 z" />
          <path d="M 28 -26 l 2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z" />
          <circle cx={32} cy={10} r={2.4} />
          <circle cx={-33} cy={6} r={2} />
        </g>
      ) : null}
      <path
        className="egg-shell"
        d="M 0 -27 C 15 -27 23 -14 23 2 C 23 18 13 27 0 27 C -13 27 -23 18 -23 2 C -23 -14 -15 -27 0 -27 Z"
      />
      <ellipse cx={0} cy={-24} rx={10} ry={4} className="egg-shine" />
      <circle cx={-15} cy={9} r={4.4} className="egg-blush" />
      <circle cx={15} cy={9} r={4.4} className="egg-blush" />

      {mood === 'happy' ? (
        <>
          <path d="M -13 -3 q 5 -6 10 0" className="egg-eye-line" />
          <path d="M 3 -3 q 5 -6 10 0" className="egg-eye-line" />
        </>
      ) : (
        <>
          <ellipse cx={-7} cy={-3} rx={5.4} ry={6.4} className="egg-eye" />
          <ellipse cx={7} cy={-3} rx={5.4} ry={6.4} className="egg-eye" />
          <circle
            cx={-7 + look.x}
            cy={-3 + look.y}
            r={2.9}
            className="egg-pupil"
          />
          <circle
            cx={7 + look.x}
            cy={-3 + look.y}
            r={2.9}
            className="egg-pupil"
          />
        </>
      )}

      {mood === 'blocked' ? (
        <>
          <path d="M -13 -12 l 7 4" className="egg-brow" />
          <path d="M 13 -12 l -7 4" className="egg-brow" />
          <path d="M -5 11 q 5 -4 10 0" className="egg-mouth" />
          <path d="M 19 -14 q 4 6 0 9 q -4 -3 0 -9 z" className="egg-sweat" />
        </>
      ) : null}
      {mood === 'waiting' ? (
        <ellipse cx={0} cy={11} rx={4} ry={5} className="egg-mouth-open" />
      ) : null}
      {mood === 'idle' ? (
        <path d="M -5 9 q 5 5 10 0" className="egg-mouth" />
      ) : null}
      {mood === 'happy' ? (
        <>
          <path d="M -8 8 q 8 9 16 0" className="egg-mouth" />
          <path
            d="M 24 -18 q 6 -2 6 4 q 0 5 -6 4 q -5 -4 0 -8 z"
            className="egg-heart"
          />
        </>
      ) : null}
    </g>
  </g>
);
