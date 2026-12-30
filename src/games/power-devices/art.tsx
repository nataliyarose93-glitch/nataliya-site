import { Face, Smoke, type Mood } from '../how-smps-works/art'
import type { Layout } from './layout'
import type { Kind } from './physics'

type ChipProps = {
  L: Layout
  kind: Kind
  name: string
  milliohms: number
  mood: Mood
  /** Voltage on the switch, 1 for the whole bus. It is drawn as water in the chip. */
  level: number
  /** The magnetising current is draining it. */
  drain: boolean
  /** 1 at the most heat that is allowed. */
  warm: number
  bang?: boolean
}

/** One chip, to scale with its resistance: twice the area is half the resistance. */
export function Chip({ L, kind, name, milliohms, mood, level, drain, warm, bang }: ChipProps) {
  const side = L.side * Math.sqrt(15 / milliohms)
  const { x, foot } = L
  const top = foot - side
  const glow = Math.max(0, Math.min(1, (warm - 0.5) / 0.7))
  const face = Math.max(0.5, Math.min(1.25, side / 80))
  const fins = L.small ? 7 : 9
  const base = L.w - (L.small ? 18 : 60)
  return (
    <g>
      <Wafer x={x} y={L.small ? 72 : 104} r={L.small ? 32 : 58} cell={side * 0.2} />
      <ellipse cx={x} cy={foot - side / 2} rx={side * 0.5 + 28} ry={side * 0.5 + 22} className="wafer-glow" opacity={glow * 0.6} />
      <rect x={x - base / 2} y={foot} width={base} height="12" rx="2" className="wafer-sink" />
      <path d={Array.from({ length: fins }, (_, i) => `M${x - base / 2 + 6 + (i * (base - 12)) / (fins - 1)} ${foot + 10}v${L.small ? 16 : 22}`).join('')} className="wafer-fins" />
      <path d={[-0.3, 0, 0.3].map((k) => `M${x + k * base} ${foot + (L.small ? 32 : 40)}q-6 6 0 12`).join('')} className="wafer-heat" opacity={glow} />
      {drain ? <path d={`M${x + side / 2} ${foot - 8}h${L.w - x - side / 2 - 4}`} className="wafer-stream" /> : null}
      <g className={`wafer-chip is-${kind}${mood === 'dead' ? ' is-gone' : ''}`}>
        <rect x={x - side / 2} y={top} width={side} height={side} rx={Math.min(8, side * 0.12)} className="wafer-body" />
        <rect x={x - side / 2 + 3} y={top + 3 + (side - 6) * (1 - level)} width={side - 6} height={(side - 6) * level} rx="3" className="wafer-water" />
        <g transform={`translate(${x} ${foot - side / 2 - 4 * face}) scale(${face})`}><Face mood={mood} x={0} y={0} /></g>
        {mood === 'dead' ? <Smoke x={x} y={top - 4} /> : null}
      </g>
      {bang ? (
        <path className="wafer-bang" d={`${Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2
          const k = (i % 2 ? 0.5 : 1) * (L.small ? 24 : 34)
          return `${i ? 'L' : 'M'}${(x + side / 2 + Math.cos(a) * k).toFixed(1)} ${(top + Math.sin(a) * k + 6).toFixed(1)}`
        }).join('')}Z`} />
      ) : null}
      <text className="wafer-note" x={x} y={L.height - 10} textAnchor="middle">{name}</text>
    </g>
  )
}

/** The disc that the chips are cut from. Larger chips, fewer of them: that is what makes them dear. */
function Wafer({ x, y, r, cell }: { x: number; y: number; r: number; cell: number }) {
  const cuts = Array.from({ length: 2 * Math.floor(r / cell) + 2 }, (_, i) => (i - Math.floor(r / cell) - 0.5) * cell).filter((d) => Math.abs(d) < r)
  return (
    <g className="wafer-disc">
      <circle cx={x} cy={y} r={r} />
      <path d={cuts.map((d) => {
        const h = Math.sqrt(r * r - d * d)
        return `M${x + d} ${y - h}v${2 * h}M${x - h} ${y + d}h${2 * h}`
      }).join('')} />
    </g>
  )
}

type FallProps = {
  L: Layout
  /** Voltage left after each ns, 1 for the whole bus. */
  points: number[]
  dead: number
  /** Time shown, in ns. */
  longest: number
  bus: number
  now?: number
  ok: boolean
}

/** How the voltage of the switch falls, and when the switch closes. */
export function Fall({ L, points, dead, longest, bus, now, ok }: FallProps) {
  const { left, right, top, bottom } = L.plot
  const x = (ns: number) => left + (Math.min(longest, ns) / longest) * (right - left)
  const y = (v: number) => bottom - 3 - v * (bottom - top - 14)
  const line = points.slice(0, Math.round(dead) + 1).map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const late = x(dead) > left + (right - left) * 0.7
  const left100 = points[Math.round(dead)]
  return (
    <g>
      <rect x={left} y={top} width={right - left} height={bottom - top} className="wafer-lane" />
      <rect x={left} y={top} width={x(dead) - left} height={bottom - top} className={ok ? 'wafer-dead' : 'wafer-dead is-late'} />
      <path d={`${line}V${y(0)}H${right}`} className="wafer-line" />
      {left100 > 0.05 ? <path d={`M${x(dead)} ${y(left100)}V${y(0)}`} className="wafer-crash" /> : null}
      <path d={`M${x(dead)} ${top}V${bottom}`} className="wafer-close" />
      <text className="wafer-note is-quiet" x={left + 5} y={top - 6}>{L.small ? '管子两端的电压' : `管子两端的电压，从 ${bus} V 往下放`}</text>
      <text className="wafer-note is-second" x={x(dead) + (late ? -6 : 6)} y={top + 17} textAnchor={late ? 'end' : 'start'}>到点合上</text>
      {now === undefined ? null : <circle cx={x(now)} cy={now > dead ? y(0) : y(points[Math.min(points.length - 1, Math.round(now))])} r="6" className="wafer-dot" />}
    </g>
  )
}

type HeatProps = { L: Layout; conduction: number; switching: number; limit: number }
export function HeatBar({ L, conduction, switching, limit }: HeatProps) {
  const { left, right, top, height } = L.bar
  const x = (w: number) => Math.min(1, w / (limit * 1.8)) * (right - left)
  const over = conduction + switching > limit
  return (
    <g>
      <text className="wafer-note is-quiet" x={left} y={top - 7}>四只管子的热</text>
      <rect x={left} y={top} width={right - left} height={height} rx="5" className="wafer-lane" />
      <rect x={left} y={top} width={x(conduction)} height={height} className="wafer-part" />
      <rect x={left + x(conduction)} y={top} width={x(conduction + switching) - x(conduction)} height={height} className="wafer-part is-second" />
      <path d={`M${left + x(limit)} ${top - 4}v${height + 8}`} className={over ? 'wafer-limit is-over' : 'wafer-limit'} />
      <text className="wafer-note is-main" x={left} y={top + height + 17}>导通 {conduction.toFixed(0)} W</text>
      <text className="wafer-note is-second" x={right} y={top + height + 17} textAnchor="end">开关 {switching.toFixed(0)} W</text>
    </g>
  )
}
