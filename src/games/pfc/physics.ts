/**
 * Physics of the level 6 game: a bridge and a boost converter between the mains and a 400 V bus.
 * No React here. `npm test` compares it with the ngspice runs in `sim/pfc/reference.json`.
 *
 * SI units, duty as a fraction. The input current is averaged over a switching cycle, which is what is
 * left of it behind the input filter.
 */
export const MAINS = 220
export const BUS = 400
/** What the wall socket and its breaker carry for long, in A RMS. */
export const SOCKET = 16
/** Share of the mains power that reaches the output. The worked example on the page uses the same two numbers. */
export const EFFICIENCY = 0.95
export const POWER_FACTOR = 0.99
/** The bus of a boost cannot stay below this: its diode would conduct straight from the mains. */
export const MAINS_PEAK = MAINS * Math.SQRT2
/** One half cycle of the mains, in seconds. */
export const HALF_CYCLE = 0.01

/** Input power that is left for the bus, with the current shaped by the controller. */
export const delivered = (mains: number, amps: number) => mains * amps * POWER_FACTOR * EFFICIENCY
export const neededAmps = (mains: number, watts: number) => watts / (mains * POWER_FACTOR * EFFICIENCY)
/** RMS current of a perfect sine that carries the same power: no shape does better. */
export const leastAmps = (watts: number, mains = MAINS) => watts / mains

/**
 * Current along each arm. `in` is negative while the lower mains wire is the positive one. `low` runs down
 * through the switch, `out` through the diode, `capacitor` is positive while it fills.
 */
export type Currents = { in: number; low: number; out: number; capacitor: number; load: number }

/* —— Round 1: one on-time per slice of the half cycle, and the coil runs empty in every switching cycle —— */

export const SLICES = 8
export const LOAD = 3000
const COIL = 12.5e-6
export const PERIOD = 20e-6
const CYCLES = Math.round(HALF_CYCLE / PERIOD)

/** One switching cycle: the coil current rises from `start` to `top`, then falls to `end` in `fall` seconds. */
export type Cycle = { volts: number; duty: number; start: number; top: number; end: number; fall: number; mean: number }

/** The on-time is set when a cycle begins. */
const sliceOf = (n: number) => Math.floor((n * SLICES) / CYCLES)

/**
 * Past `duty = 1 − volts / BUS` the coil no longer runs empty and the current climbs from cycle to cycle.
 */
export function cyclesOf(duties: number[]): Cycle[] {
  let start = 0
  return Array.from({ length: CYCLES }, (_, n) => {
    const volts = MAINS_PEAK * Math.sin((Math.PI * (n + 0.5)) / CYCLES)
    const duty = duties[sliceOf(n)]
    const off = (1 - duty) * PERIOD
    const top = start + (volts * duty * PERIOD) / COIL
    const down = (BUS - volts) / COIL
    const fall = Math.min(off, top / down)
    const end = Math.max(0, top - down * fall)
    const mean = (((start + top) / 2) * duty * PERIOD + ((top + end) / 2) * fall) / PERIOD
    const cycle = { volts, duty, start, top, end, fall, mean }
    start = end < 1e-9 ? 0 : end
    return cycle
  })
}

export type Shape = {
  /** Input current over the half cycle, evenly spaced from 0 to 1. */
  points: [number, number][]
  /** Its mean in each slice. */
  slices: number[]
  /** Power from the mains, before any loss. */
  watts: number
  /** RMS current, which is what heats the wires. */
  amps: number
  powerFactor: number
}

export function shapeOf(cycles: Cycle[]): Shape {
  const totals = Array.from({ length: SLICES }, () => ({ amps: 0, cycles: 0 }))
  let power = 0
  let square = 0
  cycles.forEach((c, n) => {
    const total = totals[sliceOf(n)]
    total.amps += c.mean
    total.cycles++
    power += (c.volts * c.mean) / CYCLES
    square += c.mean ** 2 / CYCLES
  })
  const amps = Math.sqrt(square)
  return {
    points: cycles.map((c, n) => [(n + 0.5) / CYCLES, c.mean]),
    slices: totals.map((t) => t.amps / t.cycles),
    watts: power,
    amps,
    powerFactor: amps > 0 ? power / (MAINS * amps) : 0,
  }
}

/** Highest current of the sine that brings `LOAD` to the output: the dashed line of round 1. */
export const AIM = leastAmps(LOAD / EFFICIENCY) * Math.SQRT2
/** Mean of that line in a slice. */
export const aimOf = (slice: number) => {
  const edge = (k: number) => Math.cos((Math.PI * k) / SLICES)
  return ((AIM * SLICES) / Math.PI) * (edge(slice) - edge(slice + 1))
}

/** Switching cycles in the zoom, taken from the middle of a slice. */
export const ZOOM = 3
export const zoomStart = (slice: number) => Math.round(((slice + 0.5) / SLICES) * CYCLES) - 1

/** `open` once the coil has run empty and nothing flows through it. */
export type Phase = 'on' | 'off' | 'empty'
export function coilAt(zoom: Cycle[], t: number): { phase: Phase; amps: number } {
  const n = Math.min(zoom.length - 1, Math.floor(t / PERIOD + 1e-9))
  const c = zoom[n]
  const since = t - n * PERIOD
  const on = c.duty * PERIOD
  if (since < on) return { phase: 'on', amps: c.start + ((c.top - c.start) * since) / on }
  if (since < on + c.fall) return { phase: 'off', amps: c.top + ((c.end - c.top) * (since - on)) / c.fall }
  return { phase: 'empty', amps: 0 }
}

/** The bus is taken as a steady 400 V here: the capacitor covers whatever the diode does not bring. */
export function currentsOf({ phase, amps }: { phase: Phase; amps: number }): Currents {
  const out = phase === 'off' ? amps : 0
  const load = LOAD / BUS
  return { in: amps, low: phase === 'on' ? amps : 0, out, capacitor: out - load, load }
}

export type Misshape = 'piled' | 'overload' | 'little' | 'much' | 'unlike'
export const BRIGHT: [number, number] = [2900, 3300]
export const ALIKE = 0.98
/** More than any setting reaches while the coil still runs empty. */
export const PILED = 40

export function misshapeOf({ amps, watts, powerFactor }: Shape): Misshape | undefined {
  const out = watts * EFFICIENCY
  if (amps > PILED) return 'piled'
  if (amps > SOCKET) return 'overload'
  if (out < BRIGHT[0]) return 'little'
  if (out > BRIGHT[1]) return 'much'
  return powerFactor < ALIKE ? 'unlike' : undefined
}

/** How far a slice is from the dashed line, as a share of it. */
export const offBy = (shape: Shape, slice: number) => shape.slices[slice] / aimOf(slice) - 1
export const NEAR = 0.1

/* —— Rounds 2 and 3: the bus as a store of energy —— */

export const BUS_FARADS = 2e-3
/** Half cycles on the screen. */
export const SPAN = 10
/** Limits of this example, in V. */
export const LOWEST = 350
export const HIGHEST = 450
export const STEADY: [number, number] = [380, 420]

/** [before, after] of what changes. Times are in half cycles. */
export type Event = {
  watts: [number, number]
  mains: [number, number]
  /** Input current that kept the balance before. */
  amps: number
  /** When the load or the mains changes, and when the input current follows. It only changes at a zero crossing. */
  at: number
  follow: number
}

/** The load changes at a mains peak, the mains at a zero crossing. */
const loadStep = (before: number, after: number): Event => ({
  watts: [before, after], mains: [MAINS, MAINS], amps: neededAmps(MAINS, before), at: 1.5, follow: 2,
})
const mainsDrop = (watts: number, volts: number): Event => ({
  watts: [watts, watts], mains: [MAINS, volts], amps: neededAmps(MAINS, watts), at: 2, follow: 3,
})
export const DOUBLED = loadStep(1200, 2400)
/** Round 3, per step. A retry gets the other one. */
export const EVENTS: Event[][] = [
  [loadStep(2400, 1400), loadStep(2400, 1700)],
  [mainsDrop(2600, 187), mainsDrop(2600, 195)],
]

export type Moment = {
  /** In half cycles. */
  t: number
  /** Mains voltage and current, with their sign. */
  volts: number
  amps: number
  bus: number
  /** Power taken from the bus. */
  watts: number
}
export type Run = { moments: Moment[]; stop?: { at: number; volts: number } }

/** Moments per half cycle. */
export const FINE = 40

/**
 * The bus after an event, with `amps` RMS from the next zero crossing on. The current is a sine, so power
 * arrives in pulses; the load takes constant power. At a limit the supply shuts down and the bus stays charged.
 */
export function runOf(event: Event, amps: number): Run {
  const moments: Moment[] = []
  let bus = BUS
  let stop: Run['stop']
  for (let n = 0; n <= SPAN * FINE; n++) {
    const t = n / FINE
    const wave = Math.SQRT2 * Math.sin(Math.PI * t)
    const mains = event.mains[t >= event.at ? 1 : 0]
    const drawn = stop ? 0 : t >= event.follow ? amps : event.amps
    const watts = stop ? 0 : event.watts[t >= event.at ? 1 : 0]
    moments.push({ t, volts: mains * wave, amps: drawn * wave, bus, watts })
    if (stop) continue
    const middle = 2 * Math.sin(Math.PI * (t + 0.5 / FINE)) ** 2
    const gained = ((delivered(mains, drawn) * middle - watts) * HALF_CYCLE) / FINE
    const next = Math.sqrt(Math.max(0, bus * bus + (2 * gained) / BUS_FARADS))
    if (next < LOWEST || next > HIGHEST) {
      bus = next < LOWEST ? LOWEST : HIGHEST
      stop = { at: (n + 1) / FINE, volts: bus }
    } else bus = next
  }
  return { moments, stop }
}

export function momentAt({ moments }: Run, t: number): Moment {
  const n = Math.min(moments.length - 1, Math.floor(t * FINE + 1e-9))
  const a = moments[n]
  const b = moments[Math.min(moments.length - 1, n + 1)]
  const k = t * FINE - n
  const mix = (x: number, y: number) => x + (y - x) * k
  // A step in the mains or the load stays a step.
  return { t, volts: mix(a.volts, b.volts), amps: mix(a.amps, b.amps), bus: mix(a.bus, b.bus), watts: a.watts }
}

/** Averaged over a switching cycle. */
export function averagesAt({ volts, amps, bus, watts }: Moment): Currents {
  const out = (volts * amps * POWER_FACTOR * EFFICIENCY) / bus
  const load = watts / bus
  return { in: amps, low: Math.abs(amps) - out, out, capacitor: out - load, load }
}

export type Unsteady = 'empty' | 'falling' | 'full' | 'rising'
/** The last full cycle of the mains decides. */
export function unsteadyOf({ moments, stop }: Run): Unsteady | undefined {
  if (stop) return stop.volts < BUS ? 'empty' : 'full'
  const late = moments.filter((m) => m.t >= SPAN - 2).map((m) => m.bus)
  if (Math.min(...late) < STEADY[0]) return 'falling'
  if (Math.max(...late) > STEADY[1]) return 'rising'
}
