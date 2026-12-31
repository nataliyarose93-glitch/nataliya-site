/**
 * Physics of the level 3 game: a 12 V supply, a switch, a coil, a lamp and a one-way valve (a diode).
 * No React here. `npm test` compares it with the ngspice runs in `sim/inductor/reference.json`.
 *
 * SI units.
 */
export const SUPPLY = 12
/** The lamp, with the wire of the coil. It stays the same here; a real lamp has less when it is cold. */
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

/** Volts across the open or closed switch. Without a path the coil pushes this up until the switch breaks down. */
export const switchVolts = (closed: boolean, amps: number, result: Result) =>
  closed ? 0 : result === 'stuck' ? VALVE : amps <= 0 ? SUPPLY : result === 'round' ? SUPPLY + VALVE : Infinity

/* —— A machine works the switch —— */

/** Seconds closed and open, over and over, and when the current has to be up. */
export type Beat = { on: number; off: number; by: number }
/** Where the current has to stay from then on, in amps. */
export const BAND: [number, number] = [1, 1.9]
export const COILS: [number, number] = [100e-6, 3.3e-3]

export type Stretch = { from: number; to: number; on: boolean; start: number }

/** The switch over `span`, from a coil without current. `start` is the current at the beginning of a stretch. */
export function stretches(henries: number, { on, off }: Beat, span: number): Stretch[] {
  const out: Stretch[] = []
  let start = 0
  let from = 0
  for (let closed = true; from < span - 1e-12; closed = !closed) {
    const to = Math.min(span, from + (closed ? on : off))
    out.push({ from, to, on: closed, start })
    start = coilAmps(start, henries, closed, to - from)
    from = to
  }
  return out
}

export function ampsAt(t: number, henries: number, all: Stretch[]) {
  const now = all.findLast((s) => s.from <= t) ?? all[0]
  return coilAmps(now.start, henries, now.on, Math.max(0, t - now.from))
}

/** Lowest and highest current once every beat is like the last. */
export function settled(henries: number, { on, off }: Beat) {
  // Large coils take many beats to settle, so solve it instead: each end is a straight line in the other.
  const [a, b] = [on, off].map((t) => Math.exp((-t * OHMS) / henries))
  const drop = VALVE / OHMS
  const low = Math.max(0, (FULL_AMPS * (1 - a) * b - drop * (1 - b)) / (1 - a * b))
  return { low, high: coilAmps(low, henries, true, on) }
}

export type Trouble = 'wavy' | 'slow'

/** `wavy`: up and down too far, however long it runs. `slow`: not up in time. */
export function troubleOf(henries: number, beat: Beat): Trouble | undefined {
  const { low, high } = settled(henries, beat)
  if (low < BAND[0] || high > BAND[1]) return 'wavy'
  return lowestFrom(henries, beat) < BAND[0] ? 'slow' : undefined
}

/** Lowest current from the deadline on, over the next beat. */
export function lowestFrom(henries: number, beat: Beat) {
  const all = stretches(henries, beat, beat.by + 2 * (beat.on + beat.off))
  return Math.min(ampsAt(beat.by, henries, all), ...all.filter((s) => s.from >= beat.by).map((s) => s.start))
}

const beat = (half: number): Beat => ({ on: half, off: half, by: 6 * half })
export const FIRST = beat(50e-6)
/** What the player has after round 2, and what round 3 is compared with. */
export const KNOWN = { henries: 520e-6, beat: FIRST }
/** Round 3, two variants per step, so that another try is another task. */
export const NEW_BEATS: Beat[][] = [
  [beat(100e-6), beat(80e-6)],
  [beat(25e-6), beat(30e-6)],
]
