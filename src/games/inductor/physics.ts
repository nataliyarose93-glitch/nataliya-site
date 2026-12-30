/**
 * Physics of the level 3 game: a 12 V supply, a switch, a coil and a one-way valve (a diode).
 * No React here. `npm test` compares it with the ngspice runs in `sim/inductor/reference.json`.
 *
 * SI units.
 */
export const SUPPLY = 12
/** Resistance of the coil and everything in series with it. */
export const OHMS = 4
/** Voltage across the valve while the current goes round through it. */
export const VALVE = 0.5
export const FULL_AMPS = SUPPLY / OHMS

/** Coil current after `dt`, with the switch closed or with the current circling through the valve. */
export function coilAmps(amps: number, henries: number, on: boolean, dt: number): number {
  const settled = (on ? SUPPLY : -VALVE) / OHMS
  return Math.max(0, settled + (amps - settled) * Math.exp((-dt * OHMS) / henries))
}

/* —— Where to put the valve —— */

export type Place = 'coil' | 'supply' | 'switch'
/**
 * `up` lets current through towards the positive rail: upwards for `coil` and `supply`,
 * and from the coil side to the supply side for `switch`.
 */
export type Valve = { place: Place; up: boolean }
/**
 * spark: the coil current has nowhere to go and breaks through the switch.
 * short: the valve connects plus to minus as soon as the switch closes, or even before.
 * stuck: the valve feeds the coil past the open switch.
 */
export type Result = 'round' | 'spark' | 'short' | 'stuck'

export function resultOf(valve: Valve | undefined): Result {
  if (!valve) return 'spark'
  if (valve.place === 'switch') return valve.up ? 'spark' : 'stuck'
  if (!valve.up) return 'short'
  return valve.place === 'coil' ? 'round' : 'spark'
}
