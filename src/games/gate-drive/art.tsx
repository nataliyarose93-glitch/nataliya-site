import { Face, Smoke, type Mood } from '../how-smps-works/art'
import { BUS, GATE_LIMIT, LOAD, RATED, type Sample, type Switching } from './physics'
import type { Clock, Lane, Layout } from './layout'

/*
 * The pipe follows `sim/gate-drive/run.py`: bus, upper switch, middle, lower switch, 0. The load
 * pushes its current into the middle, so it leaves upwards while the lower switch is shut.
 */

type TowerProps = {
  L: Layout
  upper: Mood
  lower: Mood
  /** Whether each dragon has its door open. */
  open: [boolean, boolean]
  /** Which way the load current leaves the middle. */
  down: boolean
  /** 1 at the most heat that is allowed. */
  heat: number
  bang?: 'pipe' | 'upper' | 'lower'
}
export function Tower({ L, upper, lower, open, down, heat, bang }: TowerProps) {
  const { bus, mid, zero, small } = L
  const wide = small ? 9 : 14
  const line = (...p: { x: number; y: number }[]) => p.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
  const load = small ? { x: mid.x, y: 34 } : { x: L.w - 24, y: mid.y }
  const way = line(load, mid, down ? zero : bus)
  return (
    <g>
      <path d={line(bus, zero)} className="dragon-pipe" strokeWidth={wide * 2} />
      <path d={line(bus, zero)} className="dragon-pipe is-inside" strokeWidth={wide * 2 - 6} />
      <path d={line(load, mid)} className="dragon-pipe" strokeWidth={wide * 1.5} />
      <path d={line(load, mid)} className="dragon-pipe is-inside" strokeWidth={wide * 1.5 - 6} />
      {bang === 'pipe' ? <path d={line(bus, zero)} className="dragon-short" strokeWidth={wide * 2 - 4} /> : <path key={String(down)} d={way} className="dragon-flow" />}
      <Tag x={bus.x} y={bus.y} text={small ? `${BUS} V` : `母线 ${BUS} V`} high small={small} />
      <Tag x={zero.x} y={zero.y} text="0 V" small={small} />
      <text className="dragon-note" x={small ? load.x + 11 : load.x + 14} y={load.y + (small ? 9 : -14)} textAnchor={small ? 'start' : 'end'}>{small ? '' : '负载 '}{LOAD} A</text>
      <Dragon L={L} at={L.upper} mood={upper} open={open[0]} heat={heat} name="上龙" />
      <Dragon L={L} at={L.lower} mood={lower} open={open[1]} heat={heat} name="下龙" second />
      {bang ? <Bang {...(bang === 'pipe' ? mid : L[bang])} r={small ? 26 : 44} /> : null}
    </g>
  )
}

function Tag({ x, y, text, high, small }: { x: number; y: number; text: string; high?: boolean; small: boolean }) {
  const w = small ? 46 : high ? 92 : 46
  return (
    <g className={high ? 'dragon-tag is-high' : 'dragon-tag'}>
      <rect x={x - w / 2} y={y - 11} width={w} height="22" rx="5" />
      <text x={x} y={y + 5} textAnchor="middle">{text}</text>
    </g>
  )
}

function Dragon({ L, at, mood, open, heat, name, second }: { L: Layout; at: { x: number; y: number }; mood: Mood; open: boolean; heat: number; name: string; second?: boolean }) {
  const gone = mood === 'dead'
  const warm = Math.max(0, Math.min(1, (heat - 0.55) / 0.65))
  const { size, small } = L
  // The door closes the pipe behind the dragon. It turns out of the way when the dragon is awake.
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <g transform={small ? `rotate(${open ? 0 : 90})` : `rotate(${open ? 90 : 0})`}><rect x={small ? -17 : -25} y="-4" width={small ? 34 : 50} height="8" rx="3" className={open ? 'dragon-door is-open' : 'dragon-door'} /></g>
      <g transform={small ? `translate(0 -12) scale(${size})` : `translate(-2 -2) scale(${size})`} className={`dragon${second ? ' is-second' : ''}${gone ? ' is-gone' : ''}`}>
        <circle r="44" className="dragon-heat" opacity={warm * 0.75} />
        <path className="dragon-horn" d="M-19 -21q-10 -8 -8 -19q9 4 15 14zM19 -21q10 -8 8 -19q-9 4 -15 14z" />
        <path className="dragon-skin" d="M-28 -10Q-27 -28 0 -28T28 -10Q30 2 24 9Q26 25 0 25T-24 9Q-30 2 -28 -10z" />
        <path className="dragon-comb" d="M-7 -27l7 -12 7 12z" />
        <Face mood={mood} x={0} y={-7} />
        <path className="dragon-nose" d="M-4 1h.1M4 1h.1" />
        {mood === 'sleepy' ? <text className="dragon-zzz" x="27" y="-22">z<tspan dy="-7" fontSize="11">z</tspan></text> : null}
        {gone ? <Smoke x={0} y={-26} /> : null}
      </g>
      <text className={`dragon-note ${second ? 'is-second' : 'is-main'}`} x={small ? 0 : -46} y={small ? 28 : 5} textAnchor={small ? 'middle' : 'end'}>{name}</text>
    </g>
  )
}

const Bang = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <path className="dragon-bang" d={`${Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2
    const k = i % 2 ? 0.55 : 1.15
    return `${i ? 'L' : 'M'}${(x + Math.cos(a) * r * k).toFixed(1)} ${(y + Math.sin(a) * r * k).toFixed(1)}`
  }).join('')}Z`} />
)

/** The voltage lane is cut off at the bottom, so that the peak shows. */
const FLOOR = 200
const CEILING = 720

/** The trace of one quantity over both handovers. */
const trace = (samples: Sample[], c: Clock, y: (s: Sample) => number) =>
  c.starts.map((from) => {
    const part = samples.filter((s) => s.t >= from && s.t <= from + c.span)
    const path = part.map((s, i) => `${i ? 'L' : 'M'}${c.x(s.t).toFixed(1)} ${y(s).toFixed(1)}`).join('')
    return `${path}H${c.x(from + c.span).toFixed(1)}`
  }).join('')

type WaveProps = { L: Layout; c: Clock; r: Switching; wake: number; peak: number; limits: boolean; quiet: number; now?: number }

/** How awake each dragon is, and the voltage that the shut one has to hold. */
export function Waves({ L, c, r, wake, peak, limits, quiet, now }: WaveProps) {
  const { gates, volts, small } = L
  const [low, high] = limits ? [-11, 21] : [-5, 18]
  const g = (v: number) => gates.bottom - ((Math.max(low, Math.min(high, v)) - low) / (high - low)) * (gates.bottom - gates.top)
  const u = (v: number) => volts.bottom - ((Math.max(FLOOR, Math.min(CEILING, v)) - FLOOR) / (CEILING - FLOOR)) * (volts.bottom - volts.top)
  const box = (lane: Lane) => c.offsets.map((x) => <rect key={x} x={x} y={lane.top} width={c.half} height={lane.bottom - lane.top} className="dragon-lane" />)
  const across = (from: number, to: number, y: (v: number) => number, name: string) => c.offsets.map((x) => <rect key={`${name}${x}`} x={x} y={y(to)} width={c.half} height={y(from) - y(to)} className={name} />)
  const rule = (at: number, name: string) => <path d={c.offsets.map((x) => `M${x} ${at}h${c.half}`).join('')} className={name} />
  const right = c.offsets[1] + c.half - 5
  return (
    <g>
      {box(gates)}
      {box(volts)}
      {r.waits.map(([shut, open], i) => {
        const [a, b] = [Math.min(shut, open), Math.max(shut, open)]
        // A gate that never shuts in time would otherwise reach into the other handover.
        const to = Math.min(b, c.starts[i] + c.span)
        return a < c.starts[i] + c.span ? <rect key={i} x={c.x(a)} y={gates.top} width={Math.max(2, c.x(to) - c.x(a))} height={gates.bottom - gates.top} className={open > shut ? 'dragon-wait' : 'dragon-wait is-clash'} /> : null
      })}
      {limits ? (
        <>
          {across(low, GATE_LIMIT[0], g, 'dragon-off')}
          {across(GATE_LIMIT[1], high, g, 'dragon-off')}
          {across(wake - quiet, wake, g, 'dragon-near')}
        </>
      ) : null}
      {rule(g(wake), 'dragon-rule is-wake')}
      <path d={trace(r.samples, c, (s) => g(s.lower))} className="dragon-line is-second" />
      <path d={trace(r.samples, c, (s) => g(s.upper))} className="dragon-line is-main" />
      <text className="dragon-note is-wake" x={right} y={g(wake) + (limits ? -5 : 15)} textAnchor="end">醒来线 {wake} V</text>
      {limits ? <text className="dragon-note is-second" x={right} y={g(GATE_LIMIT[0]) + (small ? 9 : 13)} textAnchor="end">{small ? '' : '低于 '}−{-GATE_LIMIT[0]} V 会击穿</text> : null}

      {across(peak, RATED, u, 'dragon-near')}
      {across(RATED, CEILING, u, 'dragon-off')}
      {rule(u(peak), 'dragon-rule')}
      <path d={trace(r.samples, c, (s) => u(Math.max(s.across, s.mid)))} className="dragon-line is-volts" />
      <text className="dragon-note is-second" x={right} y={u(RATED) + (small && limits ? 9 : 1)} textAnchor="end">耐压 {RATED} V</text>
      {small && limits ? null : <text className="dragon-note is-quiet" x={right} y={u(FLOOR) - 6} textAnchor="end">{small ? '关着那只的电压' : '关着的那只管子，要扛多高的电压'}</text>}
      {now === undefined ? null : <path d={`M${c.x(now)} ${gates.top - 3}V${volts.bottom + 2}`} className="dragon-now" />}
    </g>
  )
}
