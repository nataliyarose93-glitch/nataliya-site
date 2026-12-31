import type { Lane } from '../kit/Scope'
import { LOWEST, PEAK, QUIET, type Result } from './jobs'
import type { Sample, Switching } from './physics'

export type Phase = 'upperOn' | 'upperOff' | 'gap' | 'both' | 'take' | 'fall' | 'lowerOn' | 'lowerOff' | 'rise'
export type Ghost = { result: Result; name: string }
type Point = [number, number]

export const SPAN = 100
/** A stretch of time and where it is on the screen. */
type Piece = { t0: number; t1: number; x0: number; x1: number }
/** `near` is the lower switch closing, `close` the same with more around it, `wide` has the wait before it, `twice` both ways. */
export type View = 'near' | 'close' | 'wide' | 'twice'

/** When the middle passes half the bus on its way back up. */
const middleRises = ({ samples, at, setting }: Switching) =>
  samples.find((s) => s.t > at[2] && s.volts.lower > setting.bus / 2)?.t ?? at[2]

export function piecesOf(film: Switching, view: View): Piece[] {
  const on = film.at[1]
  if (view === 'near') return [{ t0: on - 14e-9, t1: on + 72e-9, x0: 0, x1: SPAN }]
  if (view === 'close') return [{ t0: on - 50e-9, t1: on + 110e-9, x0: 0, x1: SPAN }]
  if (view === 'wide') return [{ t0: film.at[0] - 25e-9, t1: film.at[0] + 245e-9, x0: 0, x1: SPAN }]
  const up = middleRises(film)
  return [
    { t0: on - 20e-9, t1: on + 80e-9, x0: 0, x1: 56 },
    { t0: up - 35e-9, t1: up + 36e-9, x0: 60, x1: SPAN },
  ]
}
/** How much time the screen shows, in ns. */
export const SHOWN: Record<View, string> = { near: '这一屏只有 86 ns', close: '这一屏只有 160 ns', wide: '这一屏只有 270 ns', twice: '左：下管接通　右：下管断开' }

const place = (t: number, p: Piece) => p.x0 + ((t - p.t0) / (p.t1 - p.t0)) * (p.x1 - p.x0)
const pieceAt = (pieces: Piece[], x: number) => pieces.find((p) => x <= p.x1) ?? pieces[pieces.length - 1]

export function sampleAt(film: Switching, pieces: Piece[], x: number): Sample {
  const p = pieceAt(pieces, x)
  const t = p.t0 + ((Math.max(x, p.x0) - p.x0) / (p.x1 - p.x0)) * (p.t1 - p.t0)
  const { samples } = film
  return samples[Math.max(0, Math.min(samples.length - 1, Math.round(t / samples[1].t)))]
}
/** Where on the screen a moment is, if it is on it. */
export function screenAt(pieces: Piece[], t?: number) {
  const p = t === undefined ? undefined : pieces.find((q) => t >= q.t0 && t <= q.t1)
  return p && place(t!, p)
}

/** What happens one after the other, cut to what the screen shows. */
export function phasesOf(film: Switching, pieces: Piece[]): { phase: Phase; from: number; to: number }[] {
  const { samples, at, waits: [[shut1, open1], [shut2, open2]], setting: { bus }, end } = film
  const passes = (after: number, share: number, down: boolean) =>
    samples.find((s) => s.t > after && (down ? s.volts.lower < share * bus : s.volts.lower > share * bus))?.t ?? end
  const [down, low] = [passes(at[1], 0.95, true), passes(at[1], 0.05, true)]
  const [up, high] = [passes(at[2], 0.05, false), passes(at[2], 0.95, false)]
  const early = Math.min(shut1, open1)
  const list: [Phase, number][] = [
    ['upperOn', 0], ['upperOff', at[0]], [open1 > shut1 ? 'gap' : 'both', early], ['take', Math.max(shut1, open1)],
    ['fall', down], ['lowerOn', low], ['lowerOff', at[2]], ['rise', up], ['gap', Math.max(high, shut2)], ['upperOn', open2],
  ]
  return pieces.flatMap((p) =>
    list.flatMap(([phase, from], i) => {
      const a = Math.max(p.t0, from)
      const b = Math.min(p.t1, list[i + 1]?.[1] ?? end)
      return b - a > 0.4e-9 ? [{ phase, from: place(a, p), to: place(b, p) }] : []
    }),
  )
}

type Axis = (v: number) => number
function Rest({ film, px, py }: { film: Switching; px: Axis; py: Axis }) {
  const rest = restOf(film)
  const [first, last] = [rest[0], rest[rest.length - 1]]
  return (
    <>
      <path className="gd-rest" d={rest.map((s, i) => `${i ? 'L' : 'M'}${px(s.t)} ${py(s.gate.lower)}`).join('')} />
      <text className="gd-name is-rest" x={(px(first.t) + px(last.t)) / 2} y={py(last.gate.lower) - 9} textAnchor="middle">停一下</text>
    </>
  )
}

type Options = { view: View; limits?: Record<'gate' | 'volts', boolean>; ghost?: Ghost; until?: number; hidden?: boolean }
const NAMES = { upper: '上管', lower: '下管' }

/** The part of the lower gate's rise during which the middle falls. */
const restOf = (film: Switching) =>
  film.samples.filter((s) => s.t > film.at[1] && s.t < film.at[2] && s.volts.lower < 0.95 * film.setting.bus && s.volts.lower > 0.03 * film.setting.bus)

export function lanesOf({ film }: Result, { view, limits, ghost, until = Infinity, hidden }: Options): Lane[] {
  const pieces = piecesOf(film, view)
  const { wake } = film.setting
  const trace = (from: Switching, pick: (s: Sample) => number, stop = Infinity) =>
    piecesOf(from, view).flatMap((p) => {
      const line = from.samples.filter((s) => s.t >= p.t0 && s.t <= p.t1 && s.t <= stop).map((s): Point => [place(s.t, p), pick(s)])
      return line.length > 1 ? [line] : []
    })
  const both = (kind: 'gate' | 'volts' | 'amps') => [
    ...(ghost && kind !== 'amps'
      ? [{ tone: 'guide' as const, dashed: true, lines: (['upper', 'lower'] as const).flatMap((arm) => trace(ghost.result.film, (s) => s[kind][arm])) }]
      : []),
    { tone: 'off' as const, lines: trace(film, (s) => s[kind].upper, until) },
    { tone: 'on' as const, lines: trace(film, (s) => s[kind].lower, until) },
  ]
  const last = pieces[0]
  const end = film.samples.filter((s) => s.t <= last.t1).at(-1)!
  const names = (kind: 'gate' | 'volts' | 'amps', shift: { upper: number; lower: number }) =>
    (px: (x: number) => number, py: (v: number) => number) =>
      until === Infinity ? (['upper', 'lower'] as const).map((arm) => (
        <text key={arm} className={`gd-name is-${arm}`} x={px(last.x1) - (arm === 'upper' ? 3 : 36)} y={py(end[kind][arm]) + shift[arm]} textAnchor="end">{NAMES[arm]}</text>
      )) : null
  const line = (px: (x: number) => number, y: number) => `M${px(0)} ${y}H${px(SPAN)}`
  return [
    {
      id: 'gate',
      no: 1,
      title: '栅极电压',
      share: view === 'near' ? 1.8 : 1.35,
      y: view === 'twice' ? [-8.5, 16] : [-2.5, 16],
      traces: hidden ? [] : both('gate'),
      draw: (px, py) =>
        hidden ? (
          <text className="pd-ask" x={px(SPAN / 2)} y={py(6.7) + 10} textAnchor="middle">？</text>
        ) : (
          <>
            <path className="gd-wake" d={line(px, py(wake))} />
            <text className="gd-name" x={px(0) + 2} y={py(wake) - 4}>门槛 {wake} V</text>
            {limits?.gate ? (
              <path className="fy-limit is-amps" d={line(px, py(wake - QUIET)) + line(px, py(LOWEST))} />
            ) : null}
            {limits?.gate && until === Infinity ? (
              <text className="gd-name is-upper" x={px(SPAN) - 2} y={py(film.dip) - 5} textAnchor="end">{volts(film.dip)}</text>
            ) : null}
            {view === 'near' ? <Rest film={film} px={(t) => px(screenAt(pieces, t) ?? SPAN)} py={py} /> : null}
            {names('gate', { upper: -5, lower: 15 })(px, py)}
          </>
        ),
    },
    {
      id: 'volts',
      no: 2,
      title: '两端的电压',
      share: 1,
      y: [-30, 690],
      traces: both('volts'),
      draw: (px, py) => (
        <>
          {limits?.volts ? <path className="fy-limit is-volts" d={line(px, py(PEAK))} /> : null}
          {names('volts', { upper: 14, lower: -5 })(px, py)}
        </>
      ),
    },
    {
      id: 'amps',
      no: 3,
      title: '电流',
      share: 0.8,
      y: [-24, 42],
      traces: both('amps'),
      draw: (px, py) => (
        <>
          <path className="gd-zero" d={line(px, py(0))} />
          {names('amps', { upper: 14, lower: -5 })(px, py)}
        </>
      ),
    },
  ]
}
export const volts = (v: number) => `${v < -0.05 ? '−' : ''}${Math.abs(v).toFixed(1)} V`
