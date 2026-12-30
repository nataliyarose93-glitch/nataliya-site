import { Face, mixHex, Smoke, type Mood } from '../how-smps-works/art'

export type Cargo = 'apple' | 'melon' | 'piano' | 'car'

const INK = '#13233c'

function Load({ cargo }: { cargo: Cargo }) {
  if (cargo === 'apple')
    return (
      <g stroke={INK} strokeWidth="2.5">
        <path d="M0 6q-17 -9 -17 9q1 17 11 17q6 -3 12 0q10 0 11 -17q0 -18 -17 -9z" fill="#8fd14f" />
        <path d="M0 6q0 -6 5 -9" fill="none" strokeLinecap="round" />
      </g>
    )
  if (cargo === 'melon')
    return (
      <g stroke={INK} strokeWidth="2.5">
        <ellipse cy="22" rx="31" ry="23" fill="#3fae5a" />
        <path d="M-14 3q-10 19 0 38M0 -1v46M14 3q10 19 0 38" fill="none" stroke="#1f6f3a" strokeWidth="4" />
      </g>
    )
  if (cargo === 'piano')
    return (
      <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
        <path d="M-36 0h72v20h-10v34h-62z" fill="#8a5a34" />
        <path d="M-40 20h70v11h-70z" fill="#fff" />
        <path d="M-30 20v7m10 -7v7m10 -7v7m10 -7v7m10 -7v7m10 -7v7" strokeWidth="4" />
        <path d="M-32 54v5M22 54v5" strokeWidth="6" />
      </g>
    )
  return (
    <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
      <path d="M-44 44v-20q1 -7 14 -8l12 -16h28l14 16q18 1 20 9v19z" fill="#3b82f6" />
      <path d="M-22 16l8 -11h9v11zM1 5h9l9 11h-18z" fill="#dff1ff" />
      <circle cx="-24" cy="45" r="10" fill="#475569" />
      <circle cx="26" cy="45" r="10" fill="#475569" />
    </g>
  )
}

/** Turns that lie side by side before the next layer starts. */
const PER_LAYER = 20

/**
 * A closed core with the winding on one side and the gap on the other, and the crane it feeds.
 * `fill` is the flux: 1 where the inductance has fallen to half. The gap is drawn wider than it is.
 */
export function Winch({ turns, gap, fill, lift, drop, cargo, mood, burnt }: {
  turns: number
  /** mm */
  gap: number
  fill: number
  /** 0 on the ground, 1 at the top. */
  lift: number
  drop: number
  cargo: Cargo
  mood: Mood
  burnt: boolean
}) {
  const full = Math.max(0, Math.min(1, (fill - 0.85) / 0.25))
  const cut = gap > 0 ? 5 + gap * 24 : 0
  const layers = Math.ceil(turns / PER_LAYER)
  const y = 150 - 76 * lift + drop
  const top = y + { apple: 22, melon: 12, piano: 0, car: 0 }[cargo]
  const lines = Math.max(0, Math.min(5, fill * 5))
  return (
    <svg className="g-art" viewBox="0 0 480 226" aria-hidden="true">
      <g fill={mixHex([143, 160, 182], [245, 158, 11], full)} stroke={INK} strokeWidth="3" strokeLinejoin="round">
        <path d={`M30 18H206V${112 - cut / 2}H164V60H72V166H164V${112 + cut / 2}H206V208H30Z`} />
      </g>
      {/* Flux lines fill the core from the inside; once it is full they spill into the air. */}
      <g className="winch-flux">
        {Array.from({ length: 5 }, (_, i) => {
          const d = 7 + i * 7
          return <rect key={i} x={30 + d} y={18 + d} width={176 - 2 * d} height={190 - 2 * d} rx="7" opacity={Math.max(0, Math.min(1, lines - i))} />
        })}
        <path d="M214 70q26 42 0 84M20 60q-16 52 0 104" opacity={full} />
      </g>
      {gap > 0 ? (
        <g>
          <rect x="162" y={112 - cut / 2} width="46" height={cut} fill="#fff6d6" />
          <path className="winch-spread" d={`M163 ${112 - cut / 2}q-9 ${cut / 2} 0 ${cut}M207 ${112 - cut / 2}q9 ${cut / 2} 0 ${cut}`} />
          <rect x="164" y={112 - cut / 2} width="42" height={cut} fill="#ffc62e" opacity={Math.min(1, fill)} />
          <text className="winch-label" x="228" y="117">缝</text>
        </g>
      ) : null}
      {Array.from({ length: layers }, (_, layer) => {
        const here = Math.min(PER_LAYER, turns - layer * PER_LAYER)
        const out = 8 + layer * 7
        return Array.from({ length: here }, (_, i) => {
          const at = 113 + (i - (here - 1) / 2) * 5
          return <path key={`${layer}-${i}`} className="winch-wire" d={`M${30 - out} ${at + 1.5}L${72 + out} ${at - 1.5}`} />
        })
      })}

      <g transform="translate(276 176)">
        <path className="g-pin" d="M-40 -16h10v7h-10zm0 18h10v7h-10zM30 -16h10v7H30zm0 18h10v7H30z" />
        <rect x="-31" y="-28" width="62" height="54" rx="10" fill={burnt ? '#7b8798' : '#3b82f6'} stroke={INK} strokeWidth="3" />
        <g className="g-chip">
          <Face mood={mood} x={0} y={-8} />
        </g>
        {burnt ? <Smoke x={0} y={-36} /> : null}
      </g>

      <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
        <path d="M446 40h16v168h-16z" fill="#ffc62e" />
        <path d="M340 28h130v14h-130z" fill="#ffc62e" />
        <path d="M446 74l16 -18M446 108l16 -18M446 142l16 -18M446 176l16 -18" />
        <circle cx="386" cy="35" r="12" fill="#fff" />
      </g>
      <path className="winch-rope" d={`M386 47V${top - drop}`} />
      <path d="M318 208H478" stroke="var(--g-ink-2)" strokeWidth="4" strokeLinecap="round" />
      <g transform={`translate(386 ${top})`}>
        <Load cargo={cargo} />
      </g>
    </svg>
  )
}
