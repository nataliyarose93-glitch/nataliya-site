/**
 * Physics of the level 5 game: one switch, one coil and one valve (a diode) on three spots that meet
 * in the middle. Where each part sits decides what the converter does with its input.
 * No React here. `npm test` compares it with the ngspice runs in `sim/buck/reference.json`.
 *
 * SI units, duty as a fraction.
 */
export const BATTERY = 12
export const HENRIES = 120e-6
export const LOAD_OHMS = 24
export const PERIOD = 10e-6
/** The output capacitor and the valve are only good for this much. */
export const RATED = 50

/** With the 5 mΩ of the battery. */
const COIL_OHMS = 0.085
const SWITCH_OHMS = 0.02
const VALVE_DROP = 0.36
const VALVE_OHMS = 0.02

export type Part = 'switch' | 'coil' | 'valve'
/** `in` leads to battery plus, `out` to the load, `low` to battery minus. The other ends all meet. */
export type Spot = 'in' | 'out' | 'low'
export type Layout = Record<Spot, Part>

export const BUCK: Layout = { in: 'switch', out: 'coil', low: 'valve' }
export const BOOST: Layout = { in: 'coil', out: 'valve', low: 'switch' }
/** Works only with the valve turned round. */
export const INVERTING: Layout = { in: 'switch', out: 'valve', low: 'coil' }

/**
 * spark: the switch opens and the coil current has nowhere to go.
 * short: closing the switch joins plus and minus, straight or through a coil that never lets go.
 * dead: nothing reaches the output.
 */
export type Kind = 'buck' | 'boost' | 'inverting'
export type Result = Kind | 'spark' | 'short' | 'dead'
export const works = (r: Result): r is Kind => r === 'buck' || r === 'boost' || r === 'inverting'
export const LAYOUT_OF: Record<Kind, Layout> = { buck: BUCK, boost: BOOST, inverting: INVERTING }

/**
 * `turned` is false while the valve points the usual way: away from `in`, towards `out`, up from `low`.
 */
export function resultOf(parts: Layout, turned = false): Result {
  const at = `${parts.in} ${parts.out} ${parts.low}${turned ? ' turned' : ''}`
  switch (at) {
    case 'switch coil valve':
      return 'buck'
    case 'coil valve switch':
      return 'boost'
    case 'switch valve coil turned':
      return 'inverting'
    // The valve now leads straight down as soon as the switch closes.
    case 'switch coil valve turned':
    case 'valve coil switch':
    // The coil sits across the battery for good, and its current never stops growing.
    case 'valve switch coil':
    case 'coil switch valve turned':
      return 'short'
    case 'valve coil switch turned':
    case 'valve switch coil turned':
      return 'dead'
    default:
      return 'spark'
  }
}

/** Average output with the coil current never reaching zero, which holds at any duty in the game. */
export function outputVolts(kind: Kind, vin: number, duty: number) {
  const off = 1 - duty
  const ohms = COIL_OHMS + duty * SWITCH_OHMS + off * VALVE_OHMS
  if (kind === 'buck') return Math.max(0, duty * vin - off * VALVE_DROP) / (1 + ohms / LOAD_OHMS)
  const lift = kind === 'boost' ? vin / off : (duty * vin) / off
  const volts = Math.max(0, lift - VALVE_DROP) / (1 + ohms / (LOAD_OHMS * off * off))
  return kind === 'boost' ? volts : -volts
}

/** Average coil current. A boost draws more than its load gets, because power in equals power out. */
export const coilAmps = (kind: Kind, vin: number, duty: number) =>
  Math.abs(outputVolts(kind, vin, duty)) / LOAD_OHMS / (kind === 'buck' ? 1 : 1 - duty)

/** Which way current runs with the switch on and off: 1 from battery plus, to the load and up from battery minus; −1 the other way. */
export type Flow = Partial<Record<Spot, 1 | -1>>

export function flowOf(parts: Layout, turned = false): { on: Flow; off: Flow } {
  switch (resultOf(parts, turned)) {
    case 'buck':
      return { on: { in: 1, out: 1 }, off: { out: 1, low: 1 } }
    case 'boost':
      return { on: { in: 1, low: -1 }, off: { in: 1, out: 1 } }
    case 'inverting':
      return { on: { in: 1, low: -1 }, off: { out: -1, low: -1 } }
    case 'short':
      return { on: { in: 1, low: -1 }, off: {} }
    case 'spark':
      return { on: parts.low === 'coil' ? { in: 1, out: 1, low: -1 } : { in: 1, out: 1 }, off: {} }
    case 'dead':
      return { on: {}, off: {} }
  }
}

/* —— One cycle: the switch is on from 0 to `duty`, and off for the rest —— */

/** Voltage of the point in the middle where the three parts meet. */
export function nodeVolts(kind: Kind, vin: number, duty: number, on: boolean) {
  const amps = coilAmps(kind, vin, duty)
  const switchDrop = SWITCH_OHMS * amps
  const valveDrop = VALVE_DROP + VALVE_OHMS * amps
  if (on) return kind === 'boost' ? switchDrop : vin - switchDrop
  if (kind === 'buck') return -valveDrop
  const out = outputVolts(kind, vin, duty)
  return kind === 'boost' ? out + valveDrop : out - valveDrop
}

/** How far the coil current climbs in one on-time. It falls by as much in the off-time. */
export function climb(kind: Kind, vin: number, duty: number) {
  const across = vin - (kind === 'buck' ? outputVolts(kind, vin, duty) : 0) - coilAmps(kind, vin, duty) * (COIL_OHMS + SWITCH_OHMS)
  return (across * duty * PERIOD) / HENRIES
}

export const isOn = (t: number, duty: number) => (t / PERIOD) % 1 < duty

export function coilAmpsAt(kind: Kind, vin: number, duty: number, t: number) {
  const phase = (t / PERIOD) % 1
  const share = phase < duty ? phase / duty : (1 - phase) / (1 - duty)
  return coilAmps(kind, vin, duty) + (share - 0.5) * climb(kind, vin, duty)
}

/** Amps in each arm, counted as in `Flow`; the capacitor's into its upper plate, the load's down through it. */
export type Currents = Record<Spot | 'capacitor' | 'load', number>

export function currentsOf(flow: Flow, coil: number, volts: number): Currents {
  const arm = (s: Spot) => (flow[s] ?? 0) * coil
  const load = volts / LOAD_OHMS
  // The battery feeds the coil and, through the valve, the load at the same time.
  if (flow.in && flow.out && flow.low) return { in: coil + load, out: load, low: -coil, load, capacitor: 0 }
  return { in: arm('in'), out: arm('out'), low: arm('low'), load, capacitor: arm('out') - load }
}

/* —— The first cycle of an arrangement that does not work, half on and half off —— */

/**
 * What a scope shows until something gives. No `node` where plus and minus are joined: its voltage then
 * depends on nothing but the wires. After a spark the switch is gone, and so is the picture.
 */
export function faultAt(parts: Layout, turned: boolean, t: number): { node?: number; coil?: number; volts: number } {
  const result = resultOf(parts, turned)
  const on = t < PERIOD / 2
  // Switch and valve lead straight to the output, so the battery has filled the capacitor.
  const filled = parts.low === 'coil' && !turned
  const volts = filled ? BATTERY - VALVE_DROP : 0
  if (result === 'dead') return { node: 0, coil: 0, volts }
  if (result === 'short') {
    if (!filled) return { volts }
    const node = BATTERY - VALVE_DROP
    return { node, coil: (node * t) / HENRIES, volts }
  }
  if (!on) return { coil: 0, volts }
  return { node: filled ? BATTERY : 0, coil: (BATTERY * t) / HENRIES, volts }
}

/* —— The tasks —— */

export type Target = { volts: number; from: number; to: number }
export const inside = (v: number, t: Target) => v >= t.from && v <= t.to

/** Round 1: half on, half off all the time. Only the wiring changes. */
export const HALF_ON = 0.5
export const TARGETS: Record<Kind, Target> = {
  buck: { volts: 6, from: 5, to: 7 },
  boost: { volts: 24, from: 22, to: 26 },
  inverting: { volts: -12, from: -13, to: -11 },
}

export const SHORTEST = 0.2
export const LONGEST = 0.85
/** Round 2 starts here, and the picture keeps it as the old one. */
export const FIRST_DUTY = 0.3
/** Round 2: 12 V in, wiring given, on-time to find. */
export const LESSONS: { kind: Kind; target: Target }[] = [
  { kind: 'buck', target: { volts: 9, from: 8.5, to: 9.5 } },
  { kind: 'boost', target: { volts: 28, from: 26, to: 30 } },
]
/** What round 2 leaves on the screen for round 3. */
export const KNOWN: Record<'buck' | 'boost', { vin: number; duty: number }> = {
  buck: { vin: BATTERY, duty: 0.75 },
  boost: { vin: BATTERY, duty: 0.6 },
}
/** Round 3: first above the target, then below it. A retry gets the other number. */
export const NEW_INPUTS = [[18, 20], [8, 9]]
export const WANTED: Target = { volts: 12, from: 11, to: 13 }

/** `never`: no on-time gets there with this wiring. */
export type Trouble = 'never' | 'low' | 'high' | 'burst'
export function troubleOf(kind: Kind, vin: number, duty: number, target: Target): Trouble | undefined {
  const volts = outputVolts(kind, vin, duty)
  if (volts > RATED) return 'burst'
  if (kind === 'buck' ? vin <= target.from : vin >= target.to) return 'never'
  return volts < target.from ? 'low' : volts > target.to ? 'high' : undefined
}
