/** Small drawings for level 1. They are characters, not circuits. */

type Mood = 'sleepy' | 'happy' | 'worried' | 'dead'

function Face({ mood, x, y }: { mood: Mood; x: number; y: number }) {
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

const Smoke = ({ x, y }: { x: number; y: number }) => (
  <g className="g-smoke">
    <circle cx={x - 10} cy={y} r="9" />
    <circle cx={x + 6} cy={y - 10} r="12" />
    <circle cx={x - 3} cy={y - 26} r="8" />
  </g>
)

/** `glow` is 0 for dark, 1 for the rated brightness. */
export function Bulb({ glow, mood, ring, label }: { glow: number; mood: Mood; ring?: number; label?: string }) {
  const lit = mood === 'dead' ? 0 : Math.min(1.8, glow)
  return (
    <svg className={`g-art g-bulb is-${mood}`} viewBox="0 0 200 200" aria-hidden="true">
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
      <Face mood={mood} x={100} y={82} />
      <path className="g-base" d="M76 150h48v9H76zm3 13h42v9H79zm8 13h26l-6 8H93z" />
      {mood === 'dead' ? <Smoke x={100} y={30} /> : null}
      {label ? (
        <text className="g-art-label" x="100" y="136" textAnchor="middle">
          {label}
        </text>
      ) : null}
    </svg>
  )
}

const mixHex = (a: number[], b: number[], k: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, k)))).join(' ')})`

/** An egg on a heat sink. It sets at about 65 °C and browns above 100 °C. */
export function Egg({ celsius }: { celsius: number }) {
  const cooked = (celsius - 45) / 25
  const burnt = (celsius - 95) / 35
  const white = burnt > 0 ? mixHex([255, 255, 255], [196, 146, 92], burnt) : mixHex([190, 214, 238], [255, 255, 255], cooked)
  const waves = Math.max(0, Math.min(1, (celsius - 40) / 50))
  return (
    <svg className="g-art" viewBox="0 0 160 110" aria-hidden="true">
      <g className="g-heat" opacity={waves}>
        <path d="M44 34q-8 -9 0 -17t0 -15M80 28q-8 -9 0 -17t0 -11M116 34q-8 -9 0 -17t0 -15" />
      </g>
      <ellipse cx="80" cy="66" rx="54" ry="17" fill={white} stroke="#7f93ab" strokeWidth="2" opacity={0.45 + 0.55 * Math.min(1, Math.max(0, cooked))} />
      <ellipse cx="84" cy="60" rx={16 + 3 * Math.min(1, Math.max(0, cooked))} ry="10" fill={burnt > 0 ? mixHex([255, 178, 32], [176, 104, 30], burnt) : '#ffb220'} />
      {burnt > 0 ? <ellipse cx="80" cy="66" rx="54" ry="17" fill="none" stroke="#8a4b1c" strokeWidth="5" opacity={Math.min(1, burnt)} /> : null}
      <path className="g-sink" d="M18 78h124v9H18zM26 87h7v16h-7zm20 0h7v16h-7zm20 0h7v16h-7zm20 0h7v16h-7zm20 0h7v16h-7zm20 0h7v16h-7z" />
    </svg>
  )
}

/** The switch: a chip with a face. */
export function Chip({ celsius, dead }: { celsius: number; dead: boolean }) {
  const heat = (celsius - 45) / 45
  const mood: Mood = dead ? 'dead' : celsius > 72 ? 'worried' : 'happy'
  return (
    <svg className={`g-art g-chip is-${mood}`} viewBox="0 0 160 130" aria-hidden="true">
      <g className="g-heat" opacity={dead ? 0 : Math.max(0, Math.min(1, heat))}>
        <path d="M50 26q-7 -7 0 -13t0 -12M80 26q-7 -7 0 -13t0 -12M110 26q-7 -7 0 -13t0 -12" />
      </g>
      <path className="g-pin" d="M18 48h16v8H18zm0 20h16v8H18zm0 20h16v8H18zM126 48h16v8h-16zm0 20h16v8h-16zm0 20h16v8h-16z" />
      <rect x="32" y="34" width="96" height="76" rx="12" fill={dead ? '#7b8798' : mixHex([59, 130, 246], [249, 115, 22], heat)} stroke="#13233c" strokeWidth="3" />
      <Face mood={mood} x={80} y={66} />
      {dead ? <Smoke x={80} y={30} /> : null}
    </svg>
  )
}

/** What the customer sees. `noise` is ripple over the limit: 1 is just acceptable. */
export function Device({ kind, noise, time }: { kind: 'lamp' | 'radio' | 'camera'; noise: number; time: number }) {
  const bad = Math.max(0, Math.min(1, (noise - 0.8) / 2))
  if (kind === 'lamp')
    return <Bulb glow={1 - bad * 0.75 * (0.5 + 0.5 * Math.sin(time * 22))} mood={noise > 1 ? 'worried' : 'happy'} />
  if (kind === 'radio') {
    const wave = Array.from({ length: 49 }, (_, i) => {
      const hiss = bad * 16 * Math.sin(i * 12.9 + Math.floor(time * 12) * 7.1) * Math.sin(i * 4.1)
      return `${i ? 'L' : 'M'}${36 + i * 2.7} ${(82 + 14 * Math.sin(i / 4 + time * 3) + hiss).toFixed(1)}`
    }).join('')
    return (
      <svg className="g-art" viewBox="0 0 200 170" aria-hidden="true">
        <path className="g-ink-line" d="M140 40l26 -30" />
        <rect className="g-case" x="18" y="40" width="164" height="112" rx="16" />
        <rect x="30" y="54" width="140" height="56" rx="8" fill="#fff" />
        <path className="g-sound" d={wave} />
        <circle className="g-knob" cx="54" cy="131" r="11" />
        <circle className="g-knob" cx="146" cy="131" r="11" />
        <path className="g-ink-line" d="M80 126h40m-40 10h40" />
      </svg>
    )
  }
  return (
    <svg className="g-art" viewBox="0 0 200 170" aria-hidden="true">
      <clipPath id="photo">
        <rect x="34" y="44" width="132" height="90" rx="6" />
      </clipPath>
      <rect className="g-case" x="20" y="30" width="160" height="118" rx="16" />
      <g clipPath="url(#photo)">
        <path fill="#bfe3ff" d="M34 44h132v90H34z" />
        <circle cx="138" cy="66" r="11" fill="#ffc62e" />
        <path fill="#14b8a6" d="M34 134l34-52 26 34 18-22 54 40z" />
        {bad > 0
          ? Array.from({ length: 8 }, (_, i) => (
              <rect key={i} x="34" y={40 + ((i * 13 + time * 16) % 100)} width="132" height="6" fill="#13233c" opacity={bad * 0.7} />
            ))
          : null}
      </g>
    </svg>
  )
}
