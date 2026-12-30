/**
 * Physics of the level 5 game: one switch, one coil and one valve (a diode) on three spots that meet
 * in the middle. Where each part sits decides what the converter does with its input.
 * No React here. `npm test` compares it with the ngspice runs in `sim/buck/reference.json`.
 *
 * SI units, duty as a fraction.
 */
export const BATTERY = 12
export const HENRIES = 220e-6
export const LOAD_OHMS = 24
export const FREQUENCY = 100e3
/** The output capacitor and the valve are only good for this much. */
export const RATED = 50

const COIL_OHMS = 0.08
const SWITCH_OHMS = 0.02
const VALVE_DROP = 0.38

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
export type Result = 'buck' | 'boost' | 'inverting' | 'spark' | 'short' | 'dead'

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
export function outputVolts(kind: 'buck' | 'boost' | 'inverting', vin: number, duty: number) {
  const off = 1 - duty
  const ohms = COIL_OHMS + duty * SWITCH_OHMS
  if (kind === 'buck') return Math.max(0, duty * vin - off * VALVE_DROP) / (1 + ohms / LOAD_OHMS)
  const lift = kind === 'boost' ? vin / off : (duty * vin) / off
  const volts = Math.max(0, lift - VALVE_DROP) / (1 + ohms / (LOAD_OHMS * off * off))
  return kind === 'boost' ? volts : -volts
}

/** Average coil current. A boost draws more than its load gets, because power in equals power out. */
export const coilAmps = (kind: 'buck' | 'boost' | 'inverting', vin: number, duty: number) =>
  Math.abs(outputVolts(kind, vin, duty)) / LOAD_OHMS / (kind === 'buck' ? 1 : 1 - duty)

/** Current with the switch on and off: 1 from battery plus, to the load and up from battery minus; −1 the other way. */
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
