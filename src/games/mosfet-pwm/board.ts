/**
 * Where everything in the circuit sits. `sim/mosfet-pwm/physics.test.ts` joins these wires up and checks
 * that every pin ends on the node it has in the ngspice netlist.
 */
import type { Point } from '../kit/board.ts'

type Part = 'battery' | 'upper' | 'lower' | 'coil' | 'capacitor' | 'load'

export const BOARD = { width: 384, height: 190 }
const TOP = 56
const LOW = 176
const X = { battery: 26, upper: 100, node: 160, coil: 244, capacitor: 306, load: 350 }
const MIDDLE = (TOP + LOW) / 2

export const AT: Record<Part, Point> = {
  battery: [X.battery, MIDDLE],
  upper: [X.upper, TOP],
  lower: [X.node, MIDDLE],
  coil: [X.coil, TOP],
  capacitor: [X.capacitor, MIDDLE],
  load: [X.load, MIDDLE],
}

/** The end towards battery plus comes first, and for the coil the end at the switches. */
export const PINS: Record<Part, [Point, Point]> = {
  battery: [[X.battery, MIDDLE - 26], [X.battery, MIDDLE + 26]],
  upper: [[X.upper - 30, TOP], [X.upper + 30, TOP]],
  lower: [[X.node, MIDDLE - 30], [X.node, MIDDLE + 30]],
  coil: [[X.coil - 34, TOP], [X.coil + 34, TOP]],
  capacitor: [[X.capacitor, MIDDLE - 7], [X.capacitor, MIDDLE + 7]],
  load: [[X.load, MIDDLE - 24], [X.load, MIDDLE + 24]],
}

/** Wires join only where an end touches another wire or a pin. */
export const WIRES: Point[][] = [
  [PINS.battery[0], [X.battery, TOP], PINS.upper[0]],
  [PINS.upper[1], PINS.coil[0]],
  [[X.node, TOP], PINS.lower[0]],
  [PINS.coil[1], [X.load, TOP], PINS.load[0]],
  [[X.capacitor, TOP], PINS.capacitor[0]],
  [PINS.battery[1], [X.battery, LOW], [X.load, LOW], PINS.load[1]],
  [PINS.lower[1], [X.node, LOW]],
  [PINS.capacitor[1], [X.capacitor, LOW]],
]

/** Dots where three or more ends meet. */
export const JOINTS: Point[] = [[X.node, TOP], [X.node, LOW], [X.capacitor, TOP], [X.capacitor, LOW]]

/** The way round the current takes with the upper switch on, and with the lower one on. */
export const LOOPS: Record<'on' | 'off', Point[]> = {
  on: [[X.battery, MIDDLE], [X.battery, TOP], [X.load, TOP], [X.load, LOW], [X.battery, LOW], [X.battery, MIDDLE]],
  off: [[X.node, LOW], [X.node, TOP], [X.load, TOP], [X.load, LOW], [X.node, LOW]],
}

/**
 * The same way round in the pieces that carry different currents: the coil's as far as the capacitor, what
 * the capacitor takes or gives, and the steady rest through the lamp. Each runs the way current flows.
 */
export const FLOWS: Record<'on' | 'off' | 'capacitor' | 'load', Point[]> = {
  on: [[X.capacitor, LOW], [X.battery, LOW], [X.battery, TOP], [X.capacitor, TOP]],
  off: [[X.capacitor, LOW], [X.node, LOW], [X.node, TOP], [X.capacitor, TOP]],
  capacitor: [[X.capacitor, TOP], [X.capacitor, LOW]],
  load: [[X.capacitor, TOP], [X.load, TOP], [X.load, LOW], [X.capacitor, LOW]],
}

/** Both switches sit in one chip. */
export const CHIP = { x: 52, y: 12, width: 152, height: 148 }
