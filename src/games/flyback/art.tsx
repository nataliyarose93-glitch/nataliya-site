import type { ReactNode } from 'react'
import { Face, Smoke, type Mood } from '../how-smps-works/art'
import { girth, type Layout } from './layout'
import { FULL_AMPS } from './physics'

/**
 * The 400 V bank on the left, the low-voltage bank on the right, and the core in the water between them
 * as a pufferfish. A toy, not a circuit.
 */

type SceneProps = {
  L: Layout
  amps: number
  /** The switch is closed: the core fills. */
  on: boolean
  /** Secondary turns, drawn one by one. */
  turns: number
  mood: Mood
  burst?: boolean
  /** Seconds, moves the water. */
  time: number
  left?: ReactNode
  children: ReactNode
}

export function Scene({ L, amps, on, turns, mood, burst, time, left, children }: SceneProps) {
  const { width: w, ground: g, bank, fish } = L
  const r = girth(L, amps)
  const giving = !on && amps > 0.005 && !burst
  const hose = g - 14
  const mouth = { x: fish.x + r * 0.94, y: fish.y - r * 0.2 }
  const land = { x: L.right - (L.small ? 20 : 26), y: g - (L.small ? 60 : 76) }
  const waves = Array.from({ length: Math.ceil((w - 2 * bank) / 24) + 2 }, (_, i) => `q6 ${i % 2 ? 5 : -5} 12 0`).join('')
  return (
    <g>
      <rect x={bank - 8} y={g + 2} width={w - 2 * bank + 16} height={L.scene - g - 2} className="puff-water" />
      <path className={giving ? 'puff-jet' : 'puff-jet is-off'} strokeWidth={3 + 9 * Math.min(1, amps / FULL_AMPS)}
        d={`M${mouth.x} ${mouth.y}Q${(mouth.x + land.x) / 2} ${Math.min(mouth.y, land.y) - 26} ${land.x} ${land.y}`} />
      <Puffer x={fish.x} y={fish.y} r={r} turns={turns} mood={mood} burst={burst} />
      <path className="puff-wave" d={`M${bank - 8 - ((time * 9) % 24)} ${g + 4}${waves}${waves}`} clipPath="url(#puff-river)" />
      <clipPath id="puff-river">
        <rect x={bank - 8} y={0} width={w - 2 * bank + 16} height={L.scene} />
      </clipPath>
      {[0, w - bank].map((x) => (
        <path key={x} className="puff-bank" d={x === 0 ? `M0 ${g}H${bank - 6}q6 0 6 8V${L.scene}H0Z` : `M${w} ${g}H${x + 6}q-6 0 -6 8V${L.scene}H${w}Z`} />
      ))}
      {burst ? null : (
        <>
          <path className="puff-hose" d={`M${bank * 0.5} ${hose}H${fish.x - r * 0.9}`} />
          {on ? <path className="puff-flow" d={`M${bank * 0.5} ${hose}H${fish.x - r * 0.9}`} /> : null}
        </>
      )}
      {left ?? <Tower L={L} on={on} dead={burst} />}
      {children}
    </g>
  )
}

/** A strong outline in one path per winding: the turns are the fish's stripes. */
function Puffer({ x, y, r, turns, mood, burst }: { x: number; y: number; r: number; turns: number; mood: Mood; burst?: boolean }) {
  const stripe = (at: number) => {
    const half = r * Math.sqrt(Math.max(0, 1 - at * at)) * 0.96
    return `M${x + at * r} ${y - half}Q${x + at * r * 1.28} ${y} ${x + at * r} ${y + half}`
  }
  const right = Array.from({ length: turns }, (_, i) => 0.46 + (0.44 * (i + 0.5)) / turns)
  const spikes = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + 0.22
    const p = (k: number, turn: number) => `${(x + Math.cos(a + turn) * r * k).toFixed(1)} ${(y + Math.sin(a + turn) * r * k).toFixed(1)}`
    return `M${p(0.97, -0.09)}L${p(1.13, 0)}L${p(0.97, 0.09)}`
  }).join('')
  if (burst)
    return (
      <g>
        <path className="puff-bang" d={Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2
          const k = i % 2 ? 0.62 : 1.25
          return `${i ? 'L' : 'M'}${(x + Math.cos(a) * r * k).toFixed(1)} ${(y - 6 + Math.sin(a) * r * k).toFixed(1)}`
        }).join('') + 'Z'} />
        <Face mood="dead" x={x} y={y - 12} />
        <Smoke x={x} y={y - r * 0.9} />
      </g>
    )
  return (
    <g>
      <path d={`M${x + r * 0.5} ${y - r * 0.82}l${r * 0.28} ${-r * 0.34}l${r * 0.08} ${r * 0.52}z`} fill="#ffc62e" stroke="#13233c" strokeWidth="2.5" strokeLinejoin="round" />
      <path className="puff-spikes" d={spikes} />
      <circle cx={x} cy={y} r={r} fill="#fff3c4" stroke="#13233c" strokeWidth="3" />
      <path className="puff-coil is-left" d={Array.from({ length: 7 }, (_, i) => stripe(-0.46 - (0.44 * (i + 0.5)) / 7)).join('')} />
      <path className="puff-coil is-right" strokeWidth={Math.min(4, (r * 0.44) / turns * 0.62)} d={right.map(stripe).join('')} />
      <g transform={`translate(${x} ${y - r * 0.18}) scale(${Math.max(0.62, r / 62)})`}>
        <Face mood={mood} x={0} y={0} />
      </g>
    </g>
  )
}

export const Volts = ({ x, y, text, className = '' }: { x: number; y: number; text: string; className?: string }) => (
  <g className={`puff-hv ${className}`}>
    <rect x={x - 27} y={y - 11} width="54" height="21" rx="5" />
    <text x={x} y={y + 4} textAnchor="middle">{text}</text>
  </g>
)

/** The bus and the switch. */
function Tower({ L, on, dead }: { L: Layout; on: boolean; dead?: boolean }) {
  const x = L.bank * 0.42
  const g = L.ground
  const h = L.small ? 74 : 92
  return (
    <g>
      <path className="puff-tower" d={`M${x - 20} ${g}L${x - 7} ${g - h}h14L${x + 20} ${g}M${x - 16} ${g - h * 0.24}h32M${x - 12} ${g - h * 0.5}h24M${x - 24} ${g - h * 0.78}h48`} />
      <Volts x={x} y={g - h - 12} text="400 V" />
      <Gate x={x} y={g - 16} on={on} dead={dead} />
    </g>
  )
}

/** The switch as a chip: yellow while it conducts. */
export function Gate({ x, y, on, dead, mood }: { x: number; y: number; on: boolean; dead?: boolean; mood?: Mood }) {
  return (
    <g>
      <rect x={x - 25} y={y - 15} width="50" height="31" rx="8" fill={dead ? '#8fa0b5' : on ? '#ffc62e' : 'var(--g-surface)'} stroke={dead ? '#13233c' : on ? '#13233c' : 'var(--g-ink)'} strokeWidth="3" />
      {mood || dead ? (
        <g transform={`translate(${x} ${y - 4}) scale(0.72)`} className={!dead && !on ? 'puff-face-ink' : ''}>
          <Face mood={dead ? 'dead' : mood!} x={0} y={0} />
        </g>
      ) : (
        <text className={`puff-gate-text${on ? ' is-on' : ''}`} x={x} y={y + 5} textAnchor="middle">{on ? '接通' : '断开'}</text>
      )}
      {dead ? <Smoke x={x} y={y - 24} /> : null}
    </g>
  )
}

export type Kind = 'chip' | 'driver' | 'fan'

type GadgetProps = {
  L: Layout
  kind: Kind
  volts: number
  /** Top of the tank, in volts. */
  max: number
  /** What it can live with. */
  band: [number, number]
  mood: Mood
  spin?: number
}

/** The customer on the low-voltage bank: a tank that shows its voltage, with a head on top. */
export function Gadget({ L, kind, volts, max, band, mood, spin = 0 }: GadgetProps) {
  const w = L.small ? 58 : 78
  const h = L.small ? 58 : 74
  const x = L.right - w / 2
  const top = L.ground - h
  const y = (v: number) => L.ground - 3 - Math.min(1, Math.max(0, v / max)) * (h - 6)
  const good = volts >= band[0] && volts <= band[1]
  const head = { y: top - (L.small ? 20 : 26), s: L.small ? 0.78 : 1 }
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} rx="8" fill="var(--g-surface)" />
      <rect x={x + 3} y={y(band[1])} width={w - 6} height={Math.max(2, y(band[0]) - y(band[1]))} fill="var(--g-ok-fill)" opacity="0.3" />
      <rect x={x + 3} y={y(volts)} width={w - 6} height={L.ground - 3 - y(volts)} fill={good ? 'var(--g-ok-fill)' : volts > band[1] ? 'var(--g-warn-fill)' : 'var(--g-guide)'} opacity="0.62" />
      <rect x={x} y={top} width={w} height={h} rx="8" fill="none" stroke="var(--g-ink)" strokeWidth="3" />
      <text className="puff-note is-big" x={L.right} y={L.ground - h / 2 + 6} textAnchor="middle">{volts.toFixed(1)} V</text>
      <g transform={`translate(${L.right} ${head.y}) scale(${head.s})`}>
        {kind === 'driver' ? (
          <>
            <path d="M0 -22v-13" stroke="var(--g-ink)" strokeWidth="3" />
            <circle cy="-38" r="5" fill={good ? '#ffc62e' : 'var(--g-surface)'} stroke="var(--g-ink)" strokeWidth="2.5" />
            <rect x="-32" y="-24" width="64" height="48" rx="14" className={mood === 'dead' ? 'puff-body is-dead' : 'puff-body'} />
          </>
        ) : kind === 'chip' ? (
          <>
            <path d="M-38 -14h8m-8 14h8m-8 14h8M30 -14h8m-8 14h8m-8 14h8" stroke="#7f93ab" strokeWidth="6" />
            <rect x="-31" y="-25" width="62" height="50" rx="8" className={mood === 'dead' ? 'puff-body is-dead' : 'puff-body'} />
          </>
        ) : (
          <>
            {[0, 1, 2, 3].map((i) => (
              <ellipse key={i} cx="0" cy="-27" rx="11" ry="17" fill="#cbd6e2" stroke="#13233c" strokeWidth="2.5" transform={`rotate(${i * 90 + spin * 420}) `} />
            ))}
            <circle r="25" className={mood === 'dead' ? 'puff-body is-dead' : 'puff-body'} />
          </>
        )}
        <Face mood={mood} x={0} y={-6} />
        {mood === 'dead' ? <Smoke x={0} y={-34} /> : null}
      </g>
    </g>
  )
}

/** Current held by the core, coloured by where it flows: into the core, or out of it. */
export type Sample = { t: number; amps: number; on: boolean }

export function CoreTrace({ samples, x, y, base }: { samples: Sample[]; x: (t: number) => number; y: (a: number) => number; base: number }) {
  const runs: Sample[][] = []
  for (const s of samples) {
    const last = runs[runs.length - 1]
    if (last && last[last.length - 1].on === s.on) last.push(s)
    else runs.push(last ? [{ ...last[last.length - 1], on: s.on }, s] : [s])
  }
  return runs.map((run, i) => {
    const d = run.map((s, n) => `${n ? 'L' : 'M'}${x(s.t).toFixed(1)} ${y(s.amps).toFixed(1)}`).join('')
    return (
      <g key={i} className={`g-trace is-${run[0].on ? 'main' : 'second'}`}>
        <path className="puff-area" d={`${d}V${base}H${x(run[0].t).toFixed(1)}Z`} />
        <path className="g-line" d={d} />
      </g>
    )
  })
}

/** The strip under the scene: current in the core over time, with the point where the core is full. */
export function Strip({ L, children, max, y }: { L: Layout; children: ReactNode; max: string; y: (a: number) => number }) {
  return (
    <g>
      <rect x="0" y={L.scene} width={L.width} height={L.height - L.scene} fill="var(--g-surface)" />
      <rect x="0" y={L.scene} width={L.width} height={y(FULL_AMPS) - L.scene} fill="var(--g-warn-fill)" opacity="0.24" />
      <path d={`M0 ${y(FULL_AMPS)}H${L.width}`} stroke="var(--g-warn-fill)" strokeWidth="2.5" strokeDasharray="7 5" />
      {children}
      <text className="puff-note is-warn" x={L.width - 8} y={y(FULL_AMPS) - 5} textAnchor="end">{max}</text>
      <path d={`M0 ${L.scene}H${L.width}`} stroke="var(--g-tint-border)" strokeWidth="1.5" />
    </g>
  )
}
