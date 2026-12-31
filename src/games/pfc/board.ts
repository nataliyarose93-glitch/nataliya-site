/**
 * Where everything in the circuit sits: the mains between the two legs of a bridge, then a boost converter.
 * `sim/pfc/physics.test.ts` joins these wires up and checks that every pin ends on the node it has in the
 * ngspice netlist. Level 17 can draw the same circuit small.
 */
import type { Currents } from './physics.ts'

export type Net = 'l' | 'n' | 'p' | 'x' | 'bus' | '0'
export type Point = [number, number]
export type Part = 'mains' | 'd1' | 'd2' | 'd3' | 'd4' | 'coil' | 'switch' | 'valve' | 'capacitor' | 'load'

export const BOARD = { width: 390, height: 214 }

const TOP = 62
const LOW = 188
const MIDDLE = 125
const AT = { a: 26, mains: 74, b: 122, coil: 170, x: 214, valve: 252, capacitor: 296, load: 352 }
const [HIGH_DIODE, LOW_DIODE] = [93, 157]
const upright = (x: number, y: number): [Point, Point] => [[x, y + 13], [x, y - 13]]

/** Ends of a part. A diode conducts from the first to the second; the first end of the rest is the positive one. */
export const PINS: Record<Part, [Point, Point]> = {
  mains: [[AT.mains - 18, MIDDLE], [AT.mains + 18, MIDDLE]],
  d1: upright(AT.a, HIGH_DIODE),
  d2: upright(AT.b, HIGH_DIODE),
  d3: upright(AT.a, LOW_DIODE),
  d4: upright(AT.b, LOW_DIODE),
  coil: [[AT.coil - 28, TOP], [AT.coil + 28, TOP]],
  switch: [[AT.x, MIDDLE - 24], [AT.x, MIDDLE + 24]],
  valve: [[AT.valve - 15, TOP], [AT.valve + 15, TOP]],
  capacitor: [[AT.capacitor, MIDDLE - 8], [AT.capacitor, MIDDLE + 8]],
  load: [[AT.load, MIDDLE - 24], [AT.load, MIDDLE + 24]],
}

/** Wires join only where an end touches another wire or a pin. */
export const WIRES: Point[][] = [
  [PINS.mains[0], [AT.a, MIDDLE]],
  [PINS.mains[1], [AT.b, MIDDLE]],
  [PINS.d3[1], PINS.d1[0]],
  [PINS.d4[1], PINS.d2[0]],
  [PINS.d1[1], [AT.a, TOP], PINS.coil[0]],
  [PINS.d2[1], [AT.b, TOP]],
  [PINS.coil[1], PINS.valve[0]],
  [[AT.x, TOP], PINS.switch[0]],
  [PINS.valve[1], [AT.load, TOP], PINS.load[0]],
  [[AT.capacitor, TOP], PINS.capacitor[0]],
  [PINS.d3[0], [AT.a, LOW], [AT.load, LOW], PINS.load[1]],
  [PINS.d4[0], [AT.b, LOW]],
  [PINS.switch[1], [AT.x, LOW]],
  [PINS.capacitor[1], [AT.capacitor, LOW]],
]

/** Dots where three or more ends meet. */
export const JOINTS: Point[] = [
  [AT.a, MIDDLE], [AT.b, MIDDLE], [AT.b, TOP], [AT.b, LOW], [AT.x, TOP], [AT.x, LOW], [AT.capacitor, TOP], [AT.capacitor, LOW],
]

/**
 * The way each current takes, as pieces that join up. The mains current uses one pair of diodes while the
 * left wire is positive and the other pair, turned round, while it is negative.
 */
export function pathsOf(arm: keyof Currents, amps: number): Point[][] {
  if (arm === 'low') return [[[AT.x, TOP], [AT.x, LOW]]]
  if (arm === 'out') return [[[AT.x, TOP], [AT.capacitor, TOP]], [[AT.capacitor, LOW], [AT.x, LOW]]]
  if (arm === 'capacitor') return [[[AT.capacitor, TOP], [AT.capacitor, LOW]]]
  if (arm === 'load') return [[[AT.capacitor, TOP], [AT.load, TOP], [AT.load, LOW], [AT.capacitor, LOW]]]
  const [from, to] = amps < 0 ? [AT.b, AT.a] : [AT.a, AT.b]
  return [
    [[AT.mains, MIDDLE], [from, MIDDLE], [from, TOP], [AT.x, TOP]],
    [[AT.x, LOW], [to, LOW], [to, MIDDLE], [AT.mains, MIDDLE]],
  ]
}

/**
 * Width of the dots for a current. One rule for every branch, so more current never looks like less: from
 * nothing, over the steady 3 to 8 A of the load, to the 70 A at the tip of a triangle in the coil.
 */
export const dotSize = (amps: number) => {
  const a = Math.abs(amps)
  return Math.min(13, 4 * Math.min(1, a / 0.2) + 1.05 * Math.sqrt(a))
}
