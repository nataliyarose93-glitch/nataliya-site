/**
 * Physics of the level 15 game: one leg of a hard-switched bridge on 400 V, solved step by step.
 * No React here. `npm test` compares it with ngspice runs of the same circuit.
 *
 * The load feeds 20 A into the middle of the leg. The lower switch takes that current and gives it
 * back; the upper one is the one that should stay shut meanwhile. Both have the same gate resistor.
 * SI units. All values are generic, for a hot 650 V silicon carbide MOSFET.
 */

export const BUS = 400
export const LOAD = 20
/** Drive voltage of a switch that is on, and what the gate survives. */
export const DRIVE = 15
export const GATE_LIMIT: [number, number] = [-8, 19]
/** Gate voltage at which the chip starts to conduct. It falls as the chip heats up. */
export const COOL_WAKE = 3.4
export const HOT_WAKE = 2.2
export const RATED = 650

/** Resistance inside the chip, in series with the one the player chooses. */
export const INNER = 3
const LOOP = 20e-9
const DAMP = 30
const EDGE = 5e-9
const KP = 12
const RD = 60e-3
const CGS = 2e-9
const CGD = { most: 0.25e-9, least: 9e-12, slope: 0.5 }
const CDS = { zero: 1.1e-9, knee: 0.8, power: 0.5 }
/** Body diode: threshold slope and series resistance. */
const DIODE = { is: 1e-9, nVt: 4 * 0.02585, r: 20e-3 }

const S = (CGD.most - CGD.least) / (1 + Math.PI / 2)
const cgd = (v: number) => (v > 0 ? S * Math.tanh(CGD.slope * v) : S * Math.atan(CGD.slope * v)) + CGD.most - S
const cds = (v: number) => CDS.zero / (1 + Math.max(v, -0.4) / CDS.knee) ** CDS.power

/** Channel current, and how it follows the gate and the drain. The channel also conducts backwards. */
function channel(vgs: number, vds: number, wake: number): [number, number, number] {
  if (vds < 0) {
    const [i, gm, gd] = channel(vgs - vds, -vds, wake)
    return [-i, -gm, gm + gd]
  }
  const over = vgs - wake
  if (over <= 0) return [0, 0, 0]
  let i = 0
  let gm = 0
  let gd = 0
  let v = vds / (1 + KP * over * RD)
  for (let k = 0; k < 4; k++) {
    if (v < over) {
      i = KP * v * (over - v / 2)
      gm = KP * v
      gd = KP * (over - v)
    } else {
      i = (KP * over * over) / 2
      gm = KP * over
      gd = 0
    }
    v -= (v + i * RD - vds) / (1 + gd * RD)
  }
  const share = 1 / (1 + gd * RD)
  return [i, gm * share, gd * share]
}

/** Current of the body diode, from source to drain, and its slope. */
function diode(vsd: number): [number, number] {
  if (vsd < 0.5) return [0, 0]
  let i = Math.max(0, (vsd - 2) / (DIODE.r + 0.05))
  for (let k = 0; k < 6; k++) {
    const f = DIODE.nVt * Math.log(1 + i / DIODE.is) + i * DIODE.r - vsd
    i = Math.max(0, i - f / (DIODE.nVt / (i + DIODE.is) + DIODE.r))
  }
  return [i, 1 / (DIODE.nVt / (i + DIODE.is) + DIODE.r)]
}

export type Setting = {
  /** Gate resistor, in ohm. */
  ohms: number
  /** Dead time, in s. */
  dead: number
  /** How far below zero the driver holds a gate that is off, in V. */
  below: number
  /** Threshold of the chip at its temperature, in V. */
  wake: number
}
export type Sample = { t: number; upper: number; lower: number; mid: number; across: number; bus: number; heat: number }
export type Switching = {
  samples: Sample[]
  /** When the drivers change: upper off, lower on, lower off, upper on. */
  at: [number, number, number, number]
  end: number
  /** Highest voltage on either switch. */
  peak: number
  /** Highest gate voltage of the upper switch while the lower one takes over, and the lowest one of either gate. */
  bump: number
  dip: number
  /** Shortest time with both switches shut, in s. Negative when both conduct at once. */
  apart: number
  /** The two waits: from one switch shut to the other one open. */
  waits: [number, number][]
  /** Heat of the leg over the two switchings of a period and the short pulse between them, in J. */
  joules: number
  /** When the peak, the bump and the dip happen. */
  when: { peak: number; bump: number; dip: number; both: number }
}

const STEP = 0.05e-9
const ON = 400e-9
const LEAD = 30e-9
const TAIL = 200e-9

export function run({ ohms, dead, below, wake }: Setting): Switching {
  const r = ohms + INNER
  const t1 = LEAD
  const t2 = t1 + dead
  const t3 = t2 + ON
  const t4 = t3 + dead
  const end = t4 + TAIL
  const ramp = (t: number, from: number) => Math.max(0, Math.min(1, (t - from) / EDGE))
  const swing = DRIVE + below
  let g1 = BUS + DRIVE + 1.4
  let g2 = -below
  let a = BUS + 1.4
  let b = BUS
  let il = 0
  const samples: Sample[] = []
  let peak = 0
  let bump = -99
  let dip = 99
  /** When the upper one shuts and the lower one opens, then the other way round. */
  let shut1 = 0
  let open1 = 0
  let shut2 = 0
  let open2 = 0
  let energy = 0
  const when = { peak: 0, bump: 0, dip: 0, both: 0 }
  const n = Math.round(end / STEP)
  const m = [0, 0, 0, 0].map(() => [0, 0, 0, 0, 0])
  for (let k = 0; k <= n; k++) {
    const t = k * STEP
    const u1 = DRIVE - swing * (ramp(t, t1) - ramp(t, t4))
    const u2 = -below + swing * (ramp(t, t2) - ramp(t, t3))
    const [i1, m1, d1] = channel(g1 - a, b - a, wake)
    const [i2, m2, d2] = channel(g2, a, wake)
    const [j1, e1] = diode(a - b)
    const [j2, e2] = diode(-a)
    const cs = CGS / STEP
    const x1 = cgd(g1 - b) / STEP
    const x2 = cgd(g2 - a) / STEP
    const y1 = cds(b - a) / STEP
    const y2 = cds(a) / STEP
    const y = 1 / r
    // Rows: gate 1, gate 2, middle, bus. Columns: their changes in this step, then the current that is left over.
    m[0] = [cs + x1 + y, 0, -cs - y, -x1, (u1 + a - g1) * y]
    m[1] = [0, cs + x2 + y, -x2, 0, (u2 - g2) * y]
    m[2] = [-cs - y - m1, -x2 + m2, cs + y1 + x2 + y2 + y + m1 + d1 + e1 + d2 + e2, -y1 - d1 - e1, i1 - j1 + LOAD - i2 + j2 - (u1 + a - g1) * y]
    m[3] = [-x1 + m1, 0, -y1 - m1 - d1 - e1, y1 + x1 + d1 + e1 + 1 / DAMP + STEP / LOOP, il + (STEP / LOOP) * (BUS - b) + (BUS - b) / DAMP - i1 + j1]
    for (let c = 0; c < 4; c++) for (let q = c + 1; q < 4; q++) {
      const f = m[q][c] / m[c][c]
      for (let z = c; z < 5; z++) m[q][z] -= f * m[c][z]
    }
    const d = [0, 0, 0, 0]
    for (let c = 3; c >= 0; c--) {
      let sum = m[c][4]
      for (let z = c + 1; z < 4; z++) sum -= m[c][z] * d[z]
      d[c] = sum / m[c][c]
    }
    g1 += d[0]
    g2 += d[1]
    a += d[2]
    b += d[3]
    il += (STEP / LOOP) * (BUS - b)
    const upper = g1 - a
    const heat = (b - a) * (i1 - j1) + a * (i2 - j2)
    energy += heat * STEP
    if (t > t1 && Math.max(b - a, a) > peak) {
      peak = Math.max(b - a, a)
      when.peak = t
    }
    if (!shut1 && t > t1 && upper < wake) shut1 = t
    if (!open1 && t > t2 && g2 > wake) open1 = t
    if (!shut2 && t > t3 && g2 < wake) shut2 = t
    if (!open2 && t > t4 && upper > wake) open2 = t
    if (shut1 && open1 && t < t3 && upper > bump) {
      bump = upper
      when.bump = t
    }
    if (Math.min(upper, g2) < dip) {
      dip = Math.min(upper, g2)
      when.dip = t
    }
    if (!when.both && t > t1 && upper > wake && g2 > wake) when.both = t
    if (k % 20 === 0) samples.push({ t, upper, lower: g2, mid: a, across: b - a, bus: il + (BUS - b) / DAMP, heat })
  }
  const waits: [number, number][] = [
    [shut1 || t3, open1],
    [shut2 || end, open2],
  ]
  return { samples, at: [t1, t2, t3, t4], end, peak, bump, dip, apart: Math.min(...waits.map(([shut, open]) => open - shut)), waits, joules: energy, when }
}
