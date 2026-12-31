/**
 * Physics of the level 14 game: one switch of a boost stage, switched hard, and the heat it makes in one period.
 * No React here. `npm test` compares it with ngspice runs of the same circuit.
 *
 * Two things make heat. While the switch is on, the current runs through its resistance. While it changes over,
 * it carries the current and holds back the voltage at once. A larger chip has less resistance, but also more
 * charge to move at every change-over, and the same driver takes longer to move it.
 * SI units. All values are generic, typical of public data sheets.
 */

export type Kind = 'si600' | 'si650' | 'si800' | 'sic650' | 'gan650' | 'sic1200'
type Device = {
  rated: number
  /** Resistance of a hot chip that the other values belong to. They grow with the size of the chip. */
  ohm: number
  /** Output charge: q1 * tanh(v / v1) + c * v. */
  q1: number
  v1: number
  c: number
  /** Gate: capacitance to the source, and to the drain at no voltage and at a high one. */
  gs: number
  gd: [number, number]
  /** Where the channel starts to conduct, and how fast it grows from there. */
  wake: number
  kp: number
  /** Size of the chip against a 650 V silicon one with the same resistance. */
  area: number
  /** What the driver puts on the gate, and the resistance on the way. */
  on: number
  off: number
  gate: number
}

const SILICON = { v1: 15, wake: 3.5, on: 12, off: 0, gate: 15 }
/** One size of silicon chip has more resistance the more voltage it is made for. */
const silicon = (rated: number): Device => ({
  ...SILICON, rated, area: (rated / 650) ** 2.2, ohm: 0.136 * (rated / 650) ** 2.2, q1: 370e-9, c: 75e-12, gs: 3e-9, gd: [0.6e-9, 6e-12], kp: 40,
})
export const DEVICES: Record<Kind, Device> = {
  si600: silicon(600),
  si650: silicon(650),
  si800: silicon(800),
  sic650: { rated: 650, area: 0.2, ohm: 0.075, q1: 40e-9, v1: 40, c: 95e-12, gs: 1.3e-9, gd: [0.2e-9, 5e-12], wake: 3, kp: 12, on: 15, off: -3, gate: 15 },
  gan650: { rated: 650, area: 0.3, ohm: 0.1, q1: 20e-9, v1: 50, c: 90e-12, gs: 0.25e-9, gd: [0.05e-9, 2e-12], wake: 1.4, kp: 30, on: 6, off: 0, gate: 15 },
  sic1200: { rated: 1200, area: 0.25, ohm: 0.12, q1: 45e-9, v1: 60, c: 65e-12, gs: 1.5e-9, gd: [0.2e-9, 5e-12], wake: 3, kp: 12, on: 15, off: -3, gate: 15 },
}

/** The diode is a silicon carbide one: no reverse recovery, only the charge of its own capacitance. */
export const DIODE = { drop: 0.9, ohm: 0.06, c0: 400e-12, bend: 1 }
/** Wiring between the switch, the diode and the bus capacitor, and what damps its ringing. */
const LOOP = 10e-9
const DAMP = 1.5
/** The gate turns before anything happens at the drain. */
const STEP = 0.1e-9

export type Setting = { kind: Kind; ohm: number; bus: number; from: number; watts: number; f: number }
/** One moment of a change-over: volts across the switch, amps into it, joules since it began. */
export type Sample = { t: number; volts: number; amps: number; joules: number }

/** The coil of level 17's supply is smaller. This one keeps the current of one period nearly level. */
export const COIL = 390e-6
/** Heat the example's heat sink takes away with a chip that stays below its limit. */
export const MOST_HEAT = 8
/** Judged on the number the player reads, which has one decimal. */
export const tooHot = (watts: number) => Math.round(watts * 10) / 10 > MOST_HEAT
/** The lowest resistance on offer, which is the largest chip drawn. */
export const LARGEST = 0.03
/** Share of the rated voltage that is used, spike included. */
export const SHARE = 0.8

const outCharge = (d: Device, n: number, v: number) => n * (d.q1 * Math.tanh(v / d.v1) + d.c * v)

/** One change-over at a constant coil current, from the driver's command on. */
function changeOver(s: Pick<Setting, 'kind' | 'ohm' | 'bus'>, load: number, on: boolean): Sample[] {
  const d = DEVICES[s.kind]
  const n = d.ohm / s.ohm
  const h = STEP
  const [gs, high, low] = [d.gs * n, d.gd[0] * n, d.gd[1] * n]
  const swing = (high - low) / (1 + Math.PI / 2)
  /** The channel at a gate voltage: ohmic at a low voltage, limited by the gate at a high one. */
  const channel = (g: number, v: number) => {
    const most = (d.kp * n * Math.max(0, g - d.wake) ** 2) / 2
    if (most <= 0) return 0
    const ohmic = v / s.ohm
    return ohmic / Math.sqrt(1 + (ohmic / most) ** 2)
  }
  let g = on ? d.off : d.on
  let k = on ? s.bus + DAMP * load : s.bus
  let v = on ? k + DIODE.drop + load * DIODE.ohm : load * s.ohm
  let loop = on ? load : 0
  const target = on ? d.on : d.off
  const samples: Sample[] = [{ t: 0, volts: v, amps: on ? 0 : load, joules: 0 }]
  let joules = 0
  let settled = 0
  for (let step = 1; step <= 6000; step++) {
    const x = v - g
    const gd = high - swing + swing * (x > 0 ? -Math.atan(x / 2) : Math.tanh(-x / 2))
    const back = v - k
    const cj = DIODE.c0 / Math.sqrt(1 + Math.max(0, -back) / DIODE.bend)
    /** Everything that follows from the drain voltage at the end of the step. */
    const at = (vd: number) => {
      const gate = ((target - g) / d.gate + (gd * (vd - v)) / h) / ((gs + gd) / h + 1 / d.gate) + g
      // The wiring: L di/dt = k - bus - R i. The diode: i = Cj d(v)/dt, and its slope once it conducts.
      const a = h / (LOOP + DAMP * h)
      const b = (LOOP * loop) / (LOOP + DAMP * h) - a * s.bus
      let kk = ((cj * (vd - back)) / h - b) / (a + cj / h)
      if (vd - kk > DIODE.drop) kk = ((cj * (vd - back)) / h + (vd - DIODE.drop) / DIODE.ohm - b) / (a + cj / h + 1 / DIODE.ohm)
      const i = a * kk + b
      const c = channel(gate, vd)
      const own = (outCharge(d, n, vd) - outCharge(d, n, v)) / h
      return { gate, kk, i, c, sum: own + (gd * (vd - v - (gate - g))) / h + c + i - load }
    }
    let [lo, hi] = [-5, s.bus * 2 + 100]
    let vd = v
    for (let tries = 0; tries < 40; tries++) {
      const f = at(vd).sum
      if (f > 0) hi = vd
      else lo = vd
      if (hi - lo < 1e-4) break
      const slope = (at(vd + 1e-3).sum - f) / 1e-3
      const next = vd - f / slope
      if (Math.abs(next - vd) < 1e-5) { vd = next; break }
      vd = next > lo && next < hi ? next : (lo + hi) / 2
    }
    const r = at(vd)
    joules += h * (load - r.i) * vd
    ;[g, v, k, loop] = [r.gate, vd, r.kk, r.i]
    samples.push({ t: step * h, volts: v, amps: load - r.i, joules })
    settled = Math.abs(loop - (on ? 0 : load)) < 0.02 * load && (on ? v < 1.3 * load * s.ohm + 0.5 : v > s.bus) ? settled + 1 : 0
    if (settled > 200) break
  }
  return samples
}

/** What happens before the drain moves is only waiting, so a change-over is shown and counted from here on. */
const LEAD = 10e-9
function trimmed(samples: Sample[], from: number, moves: (s: Sample) => boolean): Sample[] {
  const start = samples.findIndex(moves) - Math.round(from / STEP)
  // A fast gate answers in less time than that.
  const early = Array.from({ length: Math.max(0, -start) }, () => samples[0])
  const kept = [...early, ...samples.slice(Math.max(0, start))]
  return kept.map((s, i) => ({ ...s, t: i * STEP, joules: s.joules - kept[0].joules }))
}

export type Heat = {
  /** Watts while the switch is on, and at the two change-overs. */
  on: number
  closing: number
  opening: number
  total: number
}
export type Period = {
  setting: Setting
  duty: number
  /** Coil current when the switch closes and when it opens. */
  amps: [number, number]
  closing: Sample[]
  opening: Sample[]
  heat: Heat
  /** The highest voltage across the switch, spike included. */
  peak: number
}

/** One switching period once everything has settled. */
export function periodOf(setting: Setting): Period {
  const { ohm, bus, from, watts, f } = setting
  const duty = 1 - from / bus
  const mean = watts / from
  const ripple = (from * duty) / f / COIL
  const amps: [number, number] = [mean - ripple / 2, mean + ripple / 2]
  const closing = trimmed(changeOver(setting, amps[0], true), LEAD, (s) => s.amps > 0.05 * amps[0])
  const opening = trimmed(changeOver(setting, amps[1], false), LEAD, (s) => s.volts > 0.03 * bus)
  const heat = {
    on: ohm * duty * (mean ** 2 + ripple ** 2 / 12),
    closing: closing[closing.length - 1].joules * f,
    opening: opening[opening.length - 1].joules * f,
  }
  return {
    setting, duty, amps, closing, opening,
    heat: { ...heat, total: heat.on + heat.closing + heat.opening },
    peak: Math.max(...opening.map((s) => s.volts)),
  }
}

export type Trouble = 'pierced' | 'thin' | 'conducting' | 'switching'
/** Voltage first: a switch that breaks down has no time to get hot. */
export function troubleOf({ setting, peak, heat }: Period): Trouble | undefined {
  const { rated } = DEVICES[setting.kind]
  if (peak > rated) return 'pierced'
  if (peak > SHARE * rated) return 'thin'
  if (tooHot(heat.total)) return heat.on > heat.closing + heat.opening ? 'conducting' : 'switching'
}
