/** Small drawings for level 1. `BulbArt` and `EggArt` go inside another drawing. */

export type Mood = 'sleepy' | 'happy' | 'worried' | 'dead'

export function Face({ mood, x, y }: { mood: Mood; x: number; y: number }) {
  const eye = (dx: number) =>
    mood === 'dead' ? (
      <path d={`M${x + dx - 4} ${y - 4}l8 8m0 -8l-8 8`} />
    ) : mood === 'sleepy' ? (
      <path d={`M${x + dx - 5} ${y}q5 4 10 0`} />
    ) : mood === 'happy' ? (
      <path d={`M${x + dx - 5} ${y + 2}q5 -8 10 0`} />
    ) : (
      <circle cx={x + dx} cy={y} r="4" className="g-face-dot" />
    )
  const mouth = {
    sleepy: `M${x - 5} ${y + 15}h10`,
    happy: `M${x - 9} ${y + 11}q9 11 18 0`,
    worried: `M${x - 8} ${y + 18}q8 -9 16 0`,
    dead: `M${x - 8} ${y + 17}q4 -5 8 0t8 0`,
  }[mood]
  return (
    <g className="g-face">
      {eye(-14)}
      {eye(14)}
      <path d={mouth} />
    </g>
  )
}

export const Smoke = ({ x, y }: { x: number; y: number }) => (
  <g className="g-smoke">
    <circle cx={x - 10} cy={y} r="9" />
    <circle cx={x + 6} cy={y - 10} r="12" />
    <circle cx={x - 3} cy={y - 26} r="8" />
  </g>
)

type BulbProps = {
  /** 0 for dark, 1 for the rated brightness. */
  glow: number
  mood: Mood
  /** 0 to 1, a ring that closes round the bulb. */
  ring?: number
  label?: string
  /** A question mark instead of the face. */
  unknown?: boolean
}

/** 200 by 200, with the bottom of the base at y 171. */
export function BulbArt({ glow, mood, ring, label, unknown }: BulbProps) {
  const lit = mood === 'dead' || unknown ? 0 : Math.min(1.8, glow)
  return (
    <g>
      <circle cx="100" cy="86" r={48 + 40 * Math.min(1.2, lit)} fill="#ffc62e" opacity={0.26 * Math.min(1, lit)} />
      <circle cx="100" cy="86" r={52 + 16 * Math.min(1.2, lit)} fill="#ffc62e" opacity={0.34 * Math.min(1, lit)} />
      {ring !== undefined ? (
        <circle
          className="g-ring"
          cx="100"
          cy="86"
          r="76"
          pathLength="100"
          strokeDasharray={`${Math.min(1, ring) * 100} 100`}
          transform="rotate(-90 100 86)"
        />
      ) : null}
      <path
        className="g-glass"
        d="M100 34c-31 0-53 23-53 52 0 20 11 32 20 42 5 6 7 11 7 18h52c0-7 2-12 7-18 9-10 20-22 20-42 0-29-22-52-53-52z"
        style={{ fill: mood === 'dead' ? '#cfd8e3' : `color-mix(in srgb, #ffd35c ${Math.round(Math.min(1, lit) * 100)}%, #ffffff)` }}
      />
      {mood === 'dead' ? <path className="g-crack" d="M84 40l10 16-12 10 14 12m22-34l-6 14 10 8" /> : null}
      {unknown ? (
        <text className="g-unknown" x="100" y="106" textAnchor="middle">?</text>
      ) : (
        <Face mood={mood} x={100} y={82} />
      )}
      <path className="g-base" d="M76 150h48v9H76zm3 13h42v9H79zm8 13h26l-6 8H93z" />
      {mood === 'dead' ? <Smoke x={100} y={30} /> : null}
      {label ? (
        <text className="g-art-label" x="100" y="136" textAnchor="middle">
          {label}
        </text>
      ) : null}
    </g>
  )
}

export const Bulb = (props: BulbProps) => (
  <svg className="g-art" viewBox="0 0 200 200" aria-hidden="true">
    <BulbArt {...props} />
  </svg>
)

export const mixHex = (a: number[], b: number[], k: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, k)))).join(' ')})`

/** An egg on a heat sink, 160 by 103. It sets at about 65 °C and browns above 100 °C. */
export function EggArt({ celsius }: { celsius: number }) {
  const cooked = (celsius - 45) / 25
  const burnt = (celsius - 95) / 35
  const white = burnt > 0 ? mixHex([255, 255, 255], [196, 146, 92], burnt) : mixHex([190, 214, 238], [255, 255, 255], cooked)
  const waves = Math.max(0, Math.min(1, (celsius - 40) / 50))
  return (
    <g>
      <g className="g-heat" opacity={waves}>
        <path d="M44 34q-8 -9 0 -17t0 -15M80 28q-8 -9 0 -17t0 -11M116 34q-8 -9 0 -17t0 -15" />
      </g>
      <ellipse cx="80" cy="66" rx="54" ry="17" fill={white} stroke="#7f93ab" strokeWidth="2" opacity={0.45 + 0.55 * Math.min(1, Math.max(0, cooked))} />
      <ellipse cx="84" cy="60" rx={16 + 3 * Math.min(1, Math.max(0, cooked))} ry="10" fill={burnt > 0 ? mixHex([255, 178, 32], [176, 104, 30], burnt) : '#ffb220'} />
      {burnt > 0 ? <ellipse cx="80" cy="66" rx="54" ry="17" fill="none" stroke="#8a4b1c" strokeWidth="5" opacity={Math.min(1, burnt)} /> : null}
      <path className="g-sink" d="M18 78h124v9H18zM26 87h7v16h-7zm20 0h7v16h-7zm20 0h7v16h-7zm20 0h7v16h-7zm20 0h7v16h-7zm20 0h7v16h-7z" />
    </g>
  )
}
