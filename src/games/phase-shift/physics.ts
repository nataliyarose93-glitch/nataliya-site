/**
 * Physics of the level 10 game: a phase-shifted full bridge with a rectifier and an output filter.
 * No React here. `npm test` compares it with the ngspice runs in `sim/phase-shift/reference.json`.
 *
 * One leg ends each push (the leading leg), the other starts the next one (the lagging leg).
 * `shift` is how far their midpoints are apart, as a share of half a period: 1 is 180°, full output.
 *
 * SI units. All values are generic.
 */
export const RATIO = 5
export const FREQUENCY = 100e3
/** Inductance in series with the primary, leakage included. */
export const SERIES = 10e-6
export const MAGNETIZING = 500e-6
export const CHOKE = 12e-6
/** Rectifier drop. */
export const DROP = 1
/** Output capacitance of both switches in one leg, taken as linear. */
export const NODE_CAP = 1.6e-9
export const FULL_LOAD_OHMS = 48 ** 2 / 3000

const HALF = 0.5 / FREQUENCY

export type Point = {
  volts: number
  /** Primary current when a push ends, which swings the leading leg. */
  leading: number
  /** What is left of it when the next push starts. It fell together with the current in the output choke. */
  lagging: number
  /** Share of a half period lost while the primary current turns round. */
  lost: number
}

/** Settled output for one setting. `load` is a fraction of full load. */
export function settle(shift: number, load: number, vbus: number): Point {
  const ohms = FULL_LOAD_OHMS / load
  let volts = 40
  let lost = 0
  let ripple = 0
  for (let n = 0; n < 40; n++) {
    const out = volts / ohms
    lost = Math.min(shift, (2 * SERIES * out) / RATIO / vbus / HALF)
    const on = shift - lost
    // The series inductance takes its share of the voltage while the current climbs.
    const divide = (RATIO ** 2 * CHOKE) / (RATIO ** 2 * CHOKE + SERIES)
    const inside = ((vbus / RATIO) * divide * on) / (divide * on + 1 - on)
    ripple = (inside / CHOKE) * (1 - on) * HALF
    volts += 0.5 * (Math.max(0, inside - DROP) - volts)
  }
  const magnetizing = (vbus * (shift - lost) * HALF) / (2 * MAGNETIZING)
  return {
    volts,
    leading: (volts / ohms + ripple / 2) / RATIO + magnetizing,
    lagging: Math.max(0, volts / ohms - ripple / 2) / RATIO + magnetizing,
    lost,
  }
}

/** The shift that gives `want` volts, or 1 when even full output is not enough. */
export function shiftFor(want: number, load: number, vbus: number) {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (settle(mid, load, vbus).volts < want) lo = mid
    else hi = mid
  }
  return hi
}

/* —— Dead time, counted from the moment a switch really is off —— */

const OMEGA = 1 / Math.sqrt(SERIES * NODE_CAP)
const IMPEDANCE = Math.sqrt(SERIES / NODE_CAP)

/** Voltage left on the switch of the leading leg. The output choke keeps the current steady. */
export const leadingLeft = (t: number, amps: number, vbus: number) => Math.max(0, vbus - (amps * t) / NODE_CAP)

/**
 * Voltage left on the switch of the lagging leg. Only the series inductance drives it: a quarter of a
 * swing down, a rest at zero while current is left, then back up again.
 */
export function laggingLeft(t: number, amps: number, vbus: number) {
  const reach = amps * IMPEDANCE
  if (reach <= vbus) return vbus - reach * Math.sin(OMEGA * t)
  const { from, to } = laggingRest(amps, vbus)!
  if (t < from) return vbus - reach * Math.sin(OMEGA * t)
  return t <= to ? 0 : vbus * (1 - Math.cos(OMEGA * (t - to)))
}

/** While the lagging leg rests at zero. Undefined when it never gets there. */
export function laggingRest(amps: number, vbus: number): { from: number; to: number } | undefined {
  const reach = amps * IMPEDANCE
  if (reach <= vbus) return undefined
  const from = Math.asin(vbus / reach) / OMEGA
  const still = Math.sqrt(amps ** 2 - (vbus / IMPEDANCE) ** 2)
  return { from, to: from + (still * SERIES) / vbus }
}

/** Heat in one leg when its switches close with `left` volts on them, twice per period. */
export const turnOnWatts = (left: number) => NODE_CAP * left ** 2 * FREQUENCY
