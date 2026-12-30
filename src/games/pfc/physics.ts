/**
 * Physics of the level 6 game: a boost converter between the rectified mains and a 400 V bus.
 * No React here. `npm test` compares it with the ngspice runs in `sim/pfc/reference.json`.
 *
 * SI units, duty as a fraction. Input current is averaged over a switching cycle, which is what is
 * left of it behind the input filter.
 */
export const MAINS = 220
export const BUS = 400
/** What the wall socket and its breaker carry for long, in A RMS. */
export const SOCKET = 16
/** Share of the mains power that reaches the output in round 1. The worked example on the page uses the same number. */
export const EFFICIENCY = 0.95
/** The bus of a boost cannot stay below this: its diode would conduct straight from the mains. */
export const MAINS_PEAK = MAINS * Math.SQRT2

/* —— Round 1: one on-time per slice of the half cycle —— */

export const SLICES = 8
const HALF_CYCLE = 0.01
const COIL = 12.5e-6
const SWITCHING = 50e3
/** Samples per slice. */
const FINE = 24

export type Shape = {
  /** Input current over the half cycle, evenly spaced from 0 to 1. */
  points: [number, number][]
  /** Power from the mains, before any loss. */
  watts: number
  /** RMS current, which is what heats the wires. */
  amps: number
  powerFactor: number
}

/**
 * The coil runs empty in every switching cycle, so each cycle's current depends on its own duty only.
 * Past `1 − v / BUS` the coil no longer runs empty and the current climbs from cycle to cycle.
 */
export function shapeOf(duties: number[]): Shape {
  const points: [number, number][] = [[0, 0]]
  const count = SLICES * FINE
  const dt = HALF_CYCLE / count
  let extra = 0
  let power = 0
  let square = 0
  for (let n = 0; n < count; n++) {
    const at = (n + 0.5) / count
    const v = MAINS_PEAK * Math.sin(Math.PI * at)
    const d = duties[Math.floor(n / FINE)]
    const most = 1 - v / BUS
    extra = Math.max(0, extra + ((v - (1 - d) * BUS) / COIL) * dt)
    const i = (v * Math.min(d, most) ** 2) / (2 * COIL * SWITCHING * most) + extra
    points.push([at, i])
    power += (v * i) / count
    square += (i * i) / count
  }
  points.push([1, 0])
  const amps = Math.sqrt(square)
  return { points, watts: power, amps, powerFactor: amps > 0 ? power / (MAINS * amps) : 0 }
}

/** RMS current of a perfect sine that carries the same power: no shape does better. */
export const leastAmps = (watts: number, mains = MAINS) => watts / mains

/* —— Round 2: the bus as a store of energy —— */

export const BUS_FARADS = 2e-3
/** One half cycle of the mains, in seconds. */
export const BEAT = HALF_CYCLE

/**
 * Bus voltage after `dt`. The controller keeps the input current a sine of `amps` RMS, so power
 * arrives in pulses; `phase` runs from 0 to 1 over a half cycle. The load takes constant power.
 */
export function busVolts(volts: number, amps: number, mains: number, watts: number, phase: number, dt: number) {
  const arriving = 2 * mains * amps * Math.sin(Math.PI * phase) ** 2
  return Math.sqrt(Math.max(0, volts * volts + (2 * (arriving - watts) * dt) / BUS_FARADS))
}
