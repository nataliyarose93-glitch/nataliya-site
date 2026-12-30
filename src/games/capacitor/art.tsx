/** Drawings for level 2, in plot pixels. A toy, not a circuit. */

export type TramMood = 'awake' | 'nervous' | 'asleep' | 'happy' | 'burnt'

type TramProps = {
  x: number
  /** Top of the rails. */
  ground: number
  /** Width of the body. Everything else follows from it. */
  width: number
  mood: TramMood
  /** Capacitor size in pixels. */
  can: number
  canLabel: string
  /** Seconds, turns the wheels. */
  roll: number
  passenger?: boolean
  /** The can has been knocked off. */
  lost?: boolean
}

export const roofOf = (ground: number, width: number) => ground - width * 0.62

export function Tram({ x, ground, width: w, mood, can, canLabel, roll, passenger, lost }: TramProps) {
  const h = w * 0.5
  const top = roofOf(ground, w)
  const lit = mood !== 'asleep' && mood !== 'burnt'
  const wheel = w * 0.1
  const face = { x: x + w * 0.29, y: top + h * 0.4 }
  const eye = (dx: number) =>
    mood === 'burnt' ? (
      <path key={dx} d={`M${face.x + dx - 3} ${face.y - 3}l6 6m0 -6l-6 6`} />
    ) : mood === 'asleep' ? (
      <path key={dx} d={`M${face.x + dx - 4} ${face.y}q4 3 8 0`} />
    ) : mood === 'happy' ? (
      <path key={dx} d={`M${face.x + dx - 4} ${face.y + 1}q4 -7 8 0`} />
    ) : (
      <circle key={dx} cx={face.x + dx} cy={face.y} r="2.6" className="g-face-dot" />
    )
  const mouth =
    mood === 'happy' || mood === 'awake' ? 'q6 7 12 0' : mood === 'nervous' ? 'q6 -6 12 0' : 'h12'
  return (
    <g>
      <g
        className={`tram-can${lost ? ' is-lost' : ''}`}
        style={{ transformOrigin: `${x}px ${top}px` }}
      >
        <rect x={x - can * 0.33} y={top - can} width={can * 0.66} height={can} rx={can * 0.1} fill="#ffc62e" stroke="#13233c" strokeWidth="2.5" />
        <rect x={x + can * 0.12} y={top - can + 2} width={can * 0.13} height={can - 4} fill="#13233c" opacity="0.75" />
        <text className="tram-label" x={x - can * 0.33 - 6} y={top - 6} textAnchor="end">
          {canLabel}
        </text>
      </g>
      <rect x={x - w / 2} y={top} width={w} height={h} rx={w * 0.12} fill={lit ? 'var(--g-fill)' : '#8fa0b5'} stroke="#13233c" strokeWidth="3" />
      <rect x={x + w * 0.1} y={top + h * 0.12} width={w * 0.33} height={h * 0.56} rx="6" fill={lit ? '#fff7d6' : '#c6d0dc'} stroke="#13233c" strokeWidth="2" />
      {[-0.42, -0.17].map((at) => (
        <rect key={at} x={x + w * at} y={top + h * 0.16} width={w * 0.2} height={h * 0.36} rx="4" fill={lit ? '#fff7d6' : '#c6d0dc'} stroke="#13233c" strokeWidth="2" />
      ))}
      {passenger ? (
        <g>
          <circle cx={x - w * 0.32} cy={top + h * 0.38} r={w * 0.07} fill="#f7b27a" />
          <circle cx={x - w * 0.07} cy={top + h * 0.38} r={w * 0.07} fill="#e9a36b" />
        </g>
      ) : null}
      <g className="g-face tram-face">
        {eye(-8)}
        {eye(8)}
        <path d={`M${face.x - 6} ${face.y + 8}${mouth}`} />
      </g>
      {[-0.28, 0.28].map((at) => (
        <g key={at} transform={`rotate(${(roll * 400) % 360} ${x + w * at} ${ground - wheel})`}>
          <circle cx={x + w * at} cy={ground - wheel} r={wheel} fill="#ffffff" stroke="#13233c" strokeWidth="3" />
          <path d={`M${x + w * at - wheel} ${ground - wheel}h${wheel * 2}`} stroke="#13233c" strokeWidth="2" />
        </g>
      ))}
      {mood === 'burnt' ? (
        <g className="g-smoke">
          <circle cx={face.x - 6} cy={top - 6} r="7" />
          <circle cx={face.x + 6} cy={top - 16} r="9" />
        </g>
      ) : null}
    </g>
  )
}

/** A bridge with its underside at `under`. */
export function Bridge({ x, under, ground, width }: { x: number; under: number; ground: number; width: number }) {
  const top = under - 20
  return (
    <g>
      <rect x={x - width / 2 - 10} y={under} width="9" height={ground - under} fill="#b7c4d3" stroke="#13233c" strokeWidth="2" />
      <rect x={x + width / 2 + 1} y={under} width="9" height={ground - under} fill="#b7c4d3" stroke="#13233c" strokeWidth="2" />
      <rect x={x - width / 2 - 14} y={top} width={width + 28} height="20" rx="4" fill="#cbd6e2" stroke="#13233c" strokeWidth="2.5" />
    </g>
  )
}

/** A piece of rail, live or dead. */
export const Rail = ({ from, to, y, live }: { from: number; to: number; y: number; live: boolean }) => (
  <rect
    x={from}
    y={y}
    width={Math.max(0, to - from)}
    height="9"
    rx="2"
    className={live ? 'tram-live' : 'tram-dead'}
  />
)

export function Station({ x, ground, height }: { x: number; ground: number; height: number }) {
  return (
    <g>
      <path d={`M${x} ${ground}v${-height}`} stroke="#13233c" strokeWidth="3" />
      <path d={`M${x} ${ground - height}l24 8l-24 8z`} fill="#22b45f" stroke="#13233c" strokeWidth="2" strokeLinejoin="round" />
    </g>
  )
}
