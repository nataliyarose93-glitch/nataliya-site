import { Bulb, Face, mixHex, Smoke, type Mood } from '../how-smps-works/art'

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
