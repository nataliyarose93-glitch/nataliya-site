/**
 * Full bridge with an output coil whose current never stops. Compared with ngspice in
 * `sim/bridge/physics.test.ts`. A switch goes on conducting for `slow` after it is told to open, so the
 * bridge is really open for `dead − slow`.
 */
export type Setting = {
  bus: number
  /** Periods per second. In each the bridge pushes once either way. */
  f: number
  /** From the command to open to the moment even the slowest switch is open. */
  slow: number
  /** From the command to open one pair to the command to close the other. */
  dead: number
  /** Turns on the left. Each half on the right has `RIGHT_TURNS`. */
  turns: number
}

export const RIGHT_TURNS = 4
/** Rectifier and windings together. */
export const DROP = 1
/** The time the screen shows. */
export const SPAN = 5e-6

/** Limits of this example only. */
export const MARGIN = 50e-9
export const LOW = 46
export const HIGH = 52

/** One nanosecond is far below anything the screen or the slider shows. */
const TINY = 1e-12

export const ratio = (s: Setting) => s.turns / RIGHT_TURNS
export const gap = (s: Setting) => s.dead - s.slow
export const shorts = (s: Setting) => gap(s) < -TINY
/** What a push gives behind the rectifier. */
export const pulse = (s: Setting) => s.bus / ratio(s) - DROP
/** Share of the time without a push. */
export const lost = (s: Setting) => 2 * Math.max(0, gap(s)) * s.f
export const outputVolts = (s: Setting) => Math.max(0, (s.bus / ratio(s)) * (1 - lost(s)) - DROP)

export type Trouble = 'short' | 'thin' | 'gap' | 'turns' | 'high'

/** What a real supply would suffer from first. */
export function troubleOf(s: Setting): Trouble | undefined {
  if (shorts(s)) return 'short'
  if (gap(s) < MARGIN - TINY) return 'thin'
  const volts = outputVolts(s)
  if (volts > HIGH) return 'high'
  if (volts >= LOW) return undefined
  // Would the shortest safe gap have been enough?
  return outputVolts({ ...s, dead: s.slow + MARGIN }) >= LOW ? 'gap' : 'turns'
}

/** From the netlist: a load of 3 kW at 48 V, and the output coil. */
const LOAD_OHMS = 0.768
const COIL = 10e-6
export const loadAmps = (s: Setting) => outputVolts(s) / LOAD_OHMS
/** How far the coil current goes above and below the load's. */
export const swing = (s: Setting) => ((outputVolts(s) + DROP) * Math.max(0, gap(s))) / COIL / 2

export type Stretch = { from: number; to: number; push: 'a' | 'b' | 'idle' }

/** Pushes and gaps over the screen. A setting that shorts the bus ends where the second pair closes. */
export function stretches(s: Setting, span = SPAN): Stretch[] {
  const half = 1 / s.f / 2
  if (shorts(s)) return [{ from: 0, to: half, push: 'a' }]
  const out: Stretch[] = []
  for (let k = 0; k * half < span - TINY; k++) {
    const start = k * half
    const open = start + half - gap(s)
    out.push({ from: start, to: Math.min(span, open), push: k % 2 ? 'b' : 'a' })
    if (open < span - TINY) out.push({ from: open, to: Math.min(span, start + half), push: 'idle' })
  }
  return out.filter((p) => p.to - p.from > TINY)
}

/** What the coil has above or below the load's current: rising during a push, falling in a gap. */
export const spareAt = (t: number, { from, to, push }: Stretch, s: Setting) => {
  const k = Math.max(0, Math.min(1, (t - from) / (to - from)))
  return swing(s) * (push === 'idle' ? 1 - 2 * k : 2 * k - 1)
}

/** From each command to open until the slowest switch really is. */
export function openings(s: Setting, span = SPAN) {
  const half = 1 / s.f / 2
  const out: { from: number; to: number; push: 'a' | 'b' }[] = []
  for (let k = 0; k * half < span - TINY; k++) {
    const from = (k + 1) * half - s.dead
    if (from < span) out.push({ from, to: from + s.slow, push: k % 2 ? 'b' : 'a' })
  }
  return shorts(s) ? out.slice(0, 1) : out
}

/* —— Tasks —— */

/** Round 1 has switches that open at once, so there the whole dead time is the gap. */
export const PLAIN: Setting = { bus: 400, f: 200e3, slow: 0, dead: 100e-9, turns: 32 }
export const LONGEST_PLAIN = 600e-9

export const SHORTEST = 40e-9
export const LONGEST = 400e-9
export const FEWEST = 24
export const MOST = 44

/** What round 2 ends with, and round 3 starts from. */
export const KNOWN: Setting = { bus: 400, f: 200e3, slow: 120e-9, dead: 220e-9, turns: 32 }

/** Per step of round 3, and another set for another try. */
export const NEW_JOBS: Pick<Setting, 'bus' | 'f' | 'slow'>[][] = [
  [
    { bus: 400, f: 400e3, slow: 120e-9 },
    { bus: 400, f: 500e3, slow: 120e-9 },
  ],
  [
    { bus: 360, f: 400e3, slow: 160e-9 },
    { bus: 430, f: 300e3, slow: 180e-9 },
  ],
]
