import type { Lane } from '../kit/Scope'
import { DEVICES, MOST_HEAT, SHARE, type Period, type Sample } from './physics'

export type Phase = 'off' | 'closing' | 'on' | 'opening'
type Point = [number, number]

/**
 * A change-over takes a hundredth of the period and would be a single line, so the two of them are drawn far
 * wider than the rest. Both windows show the same time, and so do both sides of a setting and its ghost.
 */
const EDGE = 104e-9
export const SPAN = 100
export const PHASES: { phase: Phase; from: number; to: number }[] = [
  { phase: 'off', from: 0, to: 4 },
  { phase: 'closing', from: 4, to: 40 },
  { phase: 'on', from: 40, to: 54 },
  { phase: 'opening', from: 54, to: 90 },
  { phase: 'off', from: 90, to: SPAN },
]
const [, CLOSING, ON, OPENING, OFF] = PHASES

/** `coil` is what the coil carries. It hardly changes during a change-over. */
export type Moment = { volts: number; amps: number; heat: number; coil: number }
export type Ghost = { period: Period; name: string }

const inWindow = (samples: Sample[]) => samples.filter((s, i) => s.t <= EDGE && i % 4 === 0)
const place = (t: number, { from, to }: (typeof PHASES)[number]) => from + (Math.min(t, EDGE) / EDGE) * (to - from)

function edge(samples: Sample[], x: number, { from, to }: (typeof PHASES)[number]) {
  const t = ((x - from) / (to - from)) * EDGE
  return samples[Math.min(samples.length - 1, Math.round((t / EDGE) * (EDGE / samples[1].t)))]
}

/** What the switch does at a place on the screen. Heat is what has piled up, as watts at this frequency. */
export function momentAt(p: Period, x: number): Moment {
  const { f, ohm, bus } = p.setting
  const { closing, on } = p.heat
  if (x < CLOSING.from) return { volts: bus, amps: 0, heat: 0, coil: p.amps[0] }
  if (x < ON.from) {
    const s = edge(p.closing, x, CLOSING)
    return { volts: s.volts, amps: s.amps, heat: s.joules * f, coil: p.amps[0] }
  }
  if (x < OPENING.from) {
    const share = (x - ON.from) / (ON.to - ON.from)
    const amps = p.amps[0] + share * (p.amps[1] - p.amps[0])
    return { volts: amps * ohm, amps, heat: closing + share * on, coil: amps }
  }
  if (x < OFF.from) {
    const s = edge(p.opening, x, OPENING)
    return { volts: s.volts, amps: s.amps, heat: closing + on + s.joules * f, coil: p.amps[1] }
  }
  return { volts: bus, amps: 0, heat: p.heat.total, coil: p.amps[1] }
}

/** The same phases, with each change-over ending where voltage and current are no longer there together. */
export function beatsOf(p: Period): typeof PHASES {
  const down = p.closing.find((s, i) => i > 0 && s.volts < 0.04 * p.setting.bus)
  const gone = p.opening.find((s) => s.amps < 0.04 * p.amps[1])
  const [closed, opened] = [place(down?.t ?? EDGE, CLOSING), place(gone?.t ?? EDGE, OPENING)]
  return [
    PHASES[0],
    { ...CLOSING, to: closed },
    { phase: 'on', from: closed, to: ON.to },
    { ...OPENING, to: opened },
    { phase: 'off', from: opened, to: SPAN },
  ]
}

/** Where on the screen the voltage first passes `limit`. */
export function crossing(p: Period, limit: number) {
  const s = p.opening.find((o) => o.volts > limit)
  return s ? place(s.t, OPENING) : undefined
}

function linesOf(p: Period, until = Infinity) {
  const { f, ohm } = p.setting
  const { closing, on, total } = p.heat
  const [first, last] = [inWindow(p.closing), inWindow(p.opening)]
  const cut = (line: Point[]) => line.filter(([x]) => x <= until)
  const whole = (before: number, a: (s: Sample) => number, between: Point[], b: (s: Sample) => number, after: number) =>
    cut([
      [0, before], ...first.map((s): Point => [place(s.t, CLOSING), a(s)]), ...between,
      ...last.map((s): Point => [place(s.t, OPENING), b(s)]), [OFF.from, after], [SPAN, after],
    ])
  const level = (from: number, to: number): Point[] => [[ON.from, from], [ON.to, to]]
  return {
    volts: whole(p.setting.bus, (s) => s.volts, level(p.amps[0] * ohm, p.amps[1] * ohm), (s) => s.volts, p.setting.bus),
    amps: whole(0, (s) => s.amps, level(...p.amps), (s) => s.amps, 0),
    power: whole(0, (s) => s.volts * s.amps, level(p.amps[0] ** 2 * ohm, p.amps[1] ** 2 * ohm), (s) => s.volts * s.amps, 0),
    heat: whole(0, (s) => s.joules * f, level(closing, closing + on), (s) => closing + on + s.joules * f, total),
  }
}

type Options = { limits?: boolean; ghost?: Ghost; until?: number; hidden?: boolean; high?: boolean }
/** Amps and watts are drawn on the scale of the volts. */
const FULL = { amps: 26, power: 6500 }
const TOP_HEAT = 13

export const topVolts = (high?: boolean) => (high ? 1080 : 620)

export function lanesOf(p: Period, { limits, ghost, until, hidden, high }: Options): Lane[] {
  const top = topVolts(high)
  const l = linesOf(p, until)
  const old = ghost && linesOf(ghost.period)
  const scaled = (line: Point[], full: number) => [line.map(([x, v]): Point => [x, (v / full) * top])]
  const dashed = (lines?: Point[][]) => (lines ? [{ tone: 'guide' as const, lines, dashed: true }] : [])
  const limit = SHARE * DEVICES[p.setting.kind].rated
  const parts: [string, number, (typeof PHASES)[number]][] = [
    ['接通', p.heat.closing, CLOSING], ['通着', p.heat.on, ON], ['断开', p.heat.opening, OPENING],
  ]
  return [
    {
      id: 'switch',
      no: 1,
      title: '开关上的电压和电流',
      share: 1.45,
      y: [-0.09 * top, top],
      traces: [
        ...dashed(old && [old.volts]),
        { tone: 'heat', lines: scaled(l.power, FULL.power), fill: 0 },
        { tone: 'on', lines: scaled(l.amps, FULL.amps) },
      ],
      draw: (px, py) => (
        <>
          <path className="pd-volts" d={l.volts.map(([x, v], i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(v).toFixed(1)}`).join('')} />
          {limits ? <path className="fy-limit is-volts" d={`M${px(0)} ${py(limit)}H${px(SPAN)}`} /> : null}
          <text className="pd-name" x={px(CLOSING.from) + 2} y={py(p.setting.bus) - 6}>电压</text>
          <text className="pd-name is-amps" x={px((ON.from + ON.to) / 2)} y={py(((p.amps[1] / FULL.amps) * top)) - 7} textAnchor="middle">电流</text>
        </>
      ),
    },
    {
      id: 'heat',
      no: 2,
      title: '一个周期里积下的热',
      share: 1.1,
      y: [0, Math.max(TOP_HEAT, hidden ? 0 : p.heat.total * 1.08)],
      traces: hidden ? [] : [...dashed(old && [old.heat]), { tone: 'heat', lines: [l.heat], fill: 0 }],
      draw: (px, py) => (
        <>
          {hidden ? (
            <text className="pd-ask" x={px(SPAN / 2)} y={(py(0) + py(TOP_HEAT)) / 2 + 9} textAnchor="middle">？</text>
          ) : (
            <path className="pd-pile" d={l.heat.map(([x, v], i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(v).toFixed(1)}`).join('')} />
          )}
          {limits ? <path className="fy-limit is-amps" d={`M${px(0)} ${py(MOST_HEAT)}H${px(SPAN)}`} /> : null}
          {hidden ? null : parts.map(([name, watts, at]) => (
            <text key={name} className="pd-share" x={px((at.from + at.to) / 2)} y={py(0) - 5} textAnchor="middle">
              {name} {watts.toFixed(1)}
            </text>
          ))}
        </>
      ),
    },
  ]
}
