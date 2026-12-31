/**
 * Where everything in the winch's circuit sits. `sim/magnetics-basics/physics.test.ts` compares it with the
 * netlist that ngspice ran. The coil sits on the top bar of its core, so the core hangs below the wire.
 */
import type { Point } from '../kit/board.ts'

type Part = 'battery' | 'upper' | 'lower' | 'coil' | 'capacitor' | 'load'

export const BOARD = { width: 434, height: 238 }
const TOP = 64
const LOW = 220
const MIDDLE = (TOP + LOW) / 2
const X = { battery: 22, upper: 84, node: 134, coil: 216, capacitor: 302, motor: 346 }

/** Outside of the core, and how thick its legs are. */
export const CORE_BOX = { x: 156, y: 48, width: 120, height: 150, leg: 28 }
/** The rope runs from the motor over a wheel and down to the load. */
export const CRANE = { x: 404, wheel: 28, floor: 214 }

export const AT: Record<Part, Point> = {
  battery: [X.battery, MIDDLE],
  upper: [X.upper, TOP],
  lower: [X.node, MIDDLE],
  coil: [X.coil, TOP],
  capacitor: [X.capacitor, MIDDLE],
  load: [X.motor, MIDDLE],
}

const half = CORE_BOX.width / 2 - CORE_BOX.leg
/** The end towards battery plus comes first, and for the coil the end at the switches. */
export const PINS: Record<Part, [Point, Point]> = {
  battery: [[X.battery, MIDDLE - 26], [X.battery, MIDDLE + 26]],
  upper: [[X.upper - 30, TOP], [X.upper + 30, TOP]],
  lower: [[X.node, MIDDLE - 30], [X.node, MIDDLE + 30]],
  coil: [[X.coil - half, TOP], [X.coil + half, TOP]],
  capacitor: [[X.capacitor, MIDDLE - 7], [X.capacitor, MIDDLE + 7]],
  load: [[X.motor, MIDDLE - 21], [X.motor, MIDDLE + 21]],
}

/** Wires join only where an end touches another wire or a pin. */
export const WIRES: Point[][] = [
  [PINS.battery[0], [X.battery, TOP], PINS.upper[0]],
  [PINS.upper[1], PINS.coil[0]],
  [[X.node, TOP], PINS.lower[0]],
  [PINS.coil[1], [X.motor, TOP], PINS.load[0]],
  [[X.capacitor, TOP], PINS.capacitor[0]],
  [PINS.battery[1], [X.battery, LOW], [X.motor, LOW], PINS.load[1]],
  [PINS.lower[1], [X.node, LOW]],
  [PINS.capacitor[1], [X.capacitor, LOW]],
]

/** Dots where three or more ends meet. */
export const JOINTS: Point[] = [[X.node, TOP], [X.node, LOW], [X.capacitor, TOP], [X.capacitor, LOW]]

/** The way round the current takes with the upper switch on, and with the lower one on. */
export const LOOPS: Record<'on' | 'off', Point[]> = {
  on: [[X.battery, MIDDLE], [X.battery, TOP], [X.motor, TOP], [X.motor, LOW], [X.battery, LOW], [X.battery, MIDDLE]],
  off: [[X.node, LOW], [X.node, TOP], [X.motor, TOP], [X.motor, LOW], [X.node, LOW]],
}

/** The same way round in the pieces that carry different currents. Each runs the way current flows. */
export const FLOWS: Record<'on' | 'off' | 'capacitor' | 'load', Point[]> = {
  on: [[X.capacitor, LOW], [X.battery, LOW], [X.battery, TOP], [X.capacitor, TOP]],
  off: [[X.capacitor, LOW], [X.node, LOW], [X.node, TOP], [X.capacitor, TOP]],
  capacitor: [[X.capacitor, TOP], [X.capacitor, LOW]],
  load: [[X.capacitor, TOP], [X.motor, TOP], [X.motor, LOW], [X.capacitor, LOW]],
}
