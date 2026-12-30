import type { ReactNode } from 'react'
import { Bulb, Face, Smoke, type Mood } from '../how-smps-works/art'
import type { Layout, Pair } from './layout'

/*
 * The scene follows `sim/bridge/run.py` connection by connection:
 *   high basin = bus, low basin = 0, left lock = a, right lock = b
 *   S1 bus–a upper left, S2 a–0 lower left, S3 bus–b upper right, S4 b–0 lower right
 *   the wheel sits between a and b, where the primary is; the belt stands for the magnetic coupling
 */

type SceneProps = {
  L: Layout
  /** How far each diagonal is open, 0 to 1. */
  a: number
  b: number
  /** The diagonal that is pushing water through the wheel. */
  push?: Pair
  /** Water level in the left lock, 0 to 1. The right one is its mirror. */
  level: number
  /** Turn of the wheel in degrees. It rocks to and fro. */
  turn: number
  flood?: boolean
  /** Which gates have just closed for good. */
  shut?: boolean
  /** Size of the wheel at the load, next to the big one. */
  ratio?: number
  children: ReactNode
}

const line = (...p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')

export function Scene({ L, a, b, push, level, turn, flood, shut, ratio = 8, children }: SceneProps) {
  const { left, right, mid, shaft, top, bottom, wheel, gate } = L
  const half = shaft / 2
  const pipe = L.small ? 11 : 15
  const lock = (x: number, fill: number) => {
    const from = gate.upper + gate.thick / 2
    const to = gate.lower - gate.thick / 2
    const y = to - (to - from) * fill
    return <rect x={x - half} y={y} width={shaft} height={to - y} className="lock-water" />
  }
  const way: Record<Pair, string> = {
    a: line([left, top.from + 12], [left, mid], [right, mid], [right, bottom.to - 6]),
    b: line([right, top.from + 12], [right, mid], [left, mid], [left, bottom.to - 6]),
  }
  const small = L.small ? Math.min(wheel.r * 0.8, (wheel.r * 3.4) / ratio) : Math.min(wheel.r * 1.1, (wheel.r * 5.4) / ratio)
  const at = { x: L.load.x, y: L.small ? top.to + L.load.size * 0.92 + 22 : mid + L.load.size * 0.62 }
  return (
    <g>
      <rect x="0" y={top.from} width={L.w} height={top.to - top.from} className="lock-water" />
      <rect x="0" y={bottom.from} width={L.w} height={bottom.to - bottom.from} className="lock-water is-low" />
      <path className="lock-wave" d={`M0 ${top.from}${'q7 -5 14 0t14 0'.repeat(Math.ceil(L.w / 28))}`} />

      {[left, right].map((x) => (
        <rect key={x} x={x - half} y={top.to} width={shaft} height={bottom.from - top.to} className="lock-dry" />
      ))}
      <rect x={left + half} y={mid - pipe} width={right - left - shaft} height={pipe * 2} className={push || flood ? 'lock-water' : 'lock-dry'} />
      {lock(left, level)}
      {lock(right, 1 - level)}
      {[left, right].map((x) => (
        <g key={x}>
          <path className="lock-wall" d={line([x - half, top.to], [x - half, bottom.from])} />
          <path className="lock-wall" d={line([x + half, top.to], [x + half, bottom.from])} />
        </g>
      ))}
      {/* The pipe opens into both locks. */}
      <path className="lock-wall" d={`M${left + half} ${mid - pipe}H${right - half}M${left + half} ${mid + pipe}H${right - half}`} />
      <path className="lock-wall" d={`M0 ${top.to}H${left - half}M${left + half} ${top.to}H${right - half}M${right + half} ${top.to}H${L.w}`} />
      <path className="lock-wall" d={`M0 ${bottom.from}H${left - half}M${left + half} ${bottom.from}H${right - half}M${right + half} ${bottom.from}H${L.w}`} />

      {push && !flood ? <path key={push} className="lock-flow" d={way[push]} /> : null}
      {flood ? [left, right].map((x) => <path key={x} className="lock-flood" strokeWidth={shaft * 0.7} d={`M${x} ${top.from + 6}V${bottom.to}`} />) : null}

      <path className="lock-belt" d={`M${wheel.x} ${mid - wheel.r * 0.72}L${at.x} ${at.y - small}M${wheel.x} ${mid + wheel.r * 0.72}L${at.x} ${at.y + small}`} />
      <Wheel x={wheel.x} y={mid} r={wheel.r} turn={turn} />
      <Wheel x={at.x} y={at.y} r={small} turn={turn * 1.4} second />

      <Gate L={L} x={left} y={gate.upper} open={flood ? Math.max(a, 0.6) : a} way={-1} shut={shut} />
      <Gate L={L} x={right} y={gate.lower} open={flood ? Math.max(a, 0.6) : a} way={1} shut={shut} />
      <Gate L={L} x={right} y={gate.upper} open={b} way={1} shut={shut} />
      <Gate L={L} x={left} y={gate.lower} open={b} way={-1} shut={shut} />
      {flood ? [left, right].map((x) => <Bang key={x} x={x} y={mid} r={shaft * 0.8} />) : null}

      <g className="lock-hv">
        <rect x={wheel.x - 48} y={(top.from + top.to) / 2 - 10} width="96" height="21" rx="5" />
        <text x={wheel.x} y={(top.from + top.to) / 2 + 5} textAnchor="middle">母线 400 V</text>
      </g>
      <text className="lock-note is-quiet" x={wheel.x} y={bottom.from + (bottom.to - bottom.from) / 2 + 5} textAnchor="middle">0 V</text>
      {L.small ? null : (
        <>
          <rect x={L.w} width={L.width - L.w} height={L.height} className="lock-side" />
          <path className="lock-wall" d={`M${L.w} 0V${L.height}`} />
        </>
      )}
      {children}
    </g>
  )
}

/** A gate slides out of its shaft. The light is green once it is shut tight. */
function Gate({ L, x, y, open, way, shut }: { L: Layout; x: number; y: number; open: number; way: 1 | -1; shut?: boolean }) {
  const w = L.shaft + 8
  const t = L.gate.thick
  const tight = open <= 0
  return (
    <g transform={`translate(${x + way * open * (L.shaft - 2)} ${y})`}>
      <rect x={-w / 2} y={-t / 2} width={w} height={t} rx="4" className={`lock-gate${tight ? ' is-tight' : ''}${tight && shut ? ' is-fresh' : ''}`} />
      <path className="lock-stripes" d={[-0.3, 0, 0.3].map((k) => `M${k * w - 4} ${t / 2 - 2}l8 ${4 - t}`).join('')} />
    </g>
  )
}

function Wheel({ x, y, r, turn, second }: { x: number; y: number; r: number; turn: number; second?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <circle r={r} className={second ? 'lock-wheel is-second' : 'lock-wheel'} />
      <path className="lock-spokes" d={[0, 60, 120].map((a) => {
        const c = Math.cos((a * Math.PI) / 180) * r * 0.8
        const s = Math.sin((a * Math.PI) / 180) * r * 0.8
        return `M${-c} ${-s}L${c} ${s}`
      }).join('')} />
      <circle r={r * 0.22} fill="#13233c" />
    </g>
  )
}

const Bang = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g>
    <path className="lock-bang" d={Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2
      const k = i % 2 ? 0.55 : 1.2
      return `${i ? 'L' : 'M'}${(x + Math.cos(a) * r * k).toFixed(1)} ${(y + Math.sin(a) * r * k).toFixed(1)}`
    }).join('') + 'Z'} />
    <Smoke x={x} y={y - r} />
  </g>
)

type LoadProps = { L: Layout; volts: number; mood: Mood; glow: number; ring: number; kind: 'lamp' | 'mast'; good: boolean }

/** What hangs on the output, with its voltage below. */
export function Load({ L, volts, mood, glow, ring, kind, good }: LoadProps) {
  const { x, size } = L.load
  const y = L.top.to + (L.small ? 0 : 26)
  return (
    <g>
      <svg x={x - size / 2} y={y} width={size} height={size * 0.92}>
        {kind === 'lamp' ? <Bulb glow={glow} mood={mood} ring={ring} /> : <Mast mood={mood} ring={ring} />}
      </svg>
      <text className={`lock-note is-big ${good ? 'is-ok' : 'is-warn'}`} x={x} y={L.bottom.from - 7} textAnchor="middle">{volts.toFixed(1)} V</text>
    </g>
  )
}

/** A radio mast: 48 V is what telecom gear runs on. */
function Mast({ mood, ring }: { mood: Mood; ring: number }) {
  const alive = mood === 'happy'
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle className="g-ring" cx="100" cy="100" r="92" pathLength="100" strokeDasharray={`${Math.min(1, ring) * 100} 100`} transform="rotate(-90 100 100)" />
      <path d="M100 62L66 176M100 62l34 114M80 128h40M88 98h24" fill="none" stroke="var(--g-ink)" strokeWidth="6" strokeLinecap="round" />
      {alive ? <path className="lock-radio" d="M70 28q-16 20 0 40M130 28q16 20 0 40M54 16q-26 32 0 64M146 16q26 32 0 64" /> : null}
      <circle cx="100" cy="46" r="13" fill={alive ? '#ffc62e' : '#8fa0b5'} stroke="#13233c" strokeWidth="4" />
      <rect x="58" y="116" width="84" height="62" rx="14" fill={mood === 'dead' ? '#8fa0b5' : 'var(--g-fill)'} stroke="#13233c" strokeWidth="4" />
      <Face mood={mood} x={100} y={138} />
      {mood === 'dead' ? <Smoke x={100} y={100} /> : null}
    </svg>
  )
}

/* —— Timing —— */

/** When each gate has shut, in ns after the order, and when the other diagonal opens. */
export function Bars({ L, gates, dead, max, share, note }: {
  L: Layout
  gates: { name: string; shut: number; worst?: number }[]
  dead: number
  max: number
  /** Part of the time lost to waiting, 0 to 1. */
  share: number
  note: string
}) {
  const { left, right, top, bottom } = L.strip
  const from = left + 38
  const x = (ns: number) => from + (Math.min(max, ns) / max) * (right - from)
  const foot = L.small ? 20 : 52
  const row = (bottom - top - foot - (L.small ? 4 : 30)) / gates.length
  const start = top + (L.small ? 2 : 24)
  const end = start + row * gates.length
  const latest = Math.max(...gates.map((g) => g.worst ?? g.shut))
  const clash = dead < latest
  return (
    <g>
      <rect x={from} y={start} width={right - from} height={end - start} className="lock-lane" />
      {dead > latest ? <rect x={x(latest)} y={start} width={x(dead) - x(latest)} height={end - start} fill="var(--g-ok-fill)" opacity="0.3" /> : null}
      <rect x={x(dead)} y={start} width={right - x(dead)} height={end - start} className="lock-open" />
      {gates.map((g, i) => {
        const y = start + i * row + 2
        const h = row - 4
        return (
          <g key={g.name}>
            <text className="lock-tick" x={from - 5} y={y + h / 2 + 4} textAnchor="end">{g.name}</text>
            {g.worst ? <rect x={from} y={y} width={x(g.worst) - from} height={h} rx="3" className="lock-worst" /> : null}
            <path className={dead < g.shut ? 'lock-bar is-clash' : 'lock-bar'} d={`M${from} ${y}H${from + (x(g.shut) - from) * 0.62}L${x(g.shut)} ${y + h}H${from}Z`} />
          </g>
        )
      })}
      <path d={`M${x(dead)} ${start - 3}V${end + 3}`} className={clash ? 'lock-line is-clash' : 'lock-line'} />
      {L.small ? null : (
        <>
          <text className="lock-note is-quiet" x={from} y={start - 8}>还没关严</text>
          <text className="lock-note is-second" x={right} y={start - 8} textAnchor="end">对面已打开</text>
        </>
      )}
      {L.small ? null : <text className="lock-note is-quiet" x={from} y={bottom - 25}>每推一次，等掉多少时间</text>}
      <g transform={`translate(0 ${bottom - 15})`}>
        <text className="lock-tick" x={from - 5} y={11} textAnchor="end">{L.small ? '等掉' : ''}</text>
        <rect x={from} width={right - from} height="14" rx="4" className="lock-lane" />
        <rect x={from} width={(right - from) * Math.min(1, share)} height="14" rx="4" fill="var(--g-warn-fill)" />
        <text className="lock-tick is-strong" x={right - 5} y={11} textAnchor="end">{note}</text>
      </g>
    </g>
  )
}

export const Progress = ({ x, y, share }: { x: number; y: number; share: number }) => (
  <g>
    <rect x={x - 50} y={y} width="100" height="7" rx="3.5" fill="var(--g-surface)" />
    <rect x={x - 50} y={y} width={100 * Math.min(1, share)} height="7" rx="3.5" fill="var(--g-ok-fill)" />
  </g>
)

