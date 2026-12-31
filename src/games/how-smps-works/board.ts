/**
 * Where everything in the two circuits of level 1 sits. `sim/how-smps-works/physics.test.ts` compares
 * both with the netlists that ngspice ran.
 */
import type { Point } from '../kit/board.ts'

/* —— The switching supply —— */

export const BOARD = { width: 400, height: 186 }
const TOP = 62
const LOW = 172
const MIDDLE = (TOP + LOW) / 2
const X = { battery: 30, upper: 104, node: 166, coil: 220, capacitor: 272, riser: 300, lamp: 350 }
/** The lamp stands upright, so both wires come to its base. */
const BASE = 147

export const AT = {
  battery: [X.battery, MIDDLE],
  upper: [X.upper, TOP],
  lower: [X.node, MIDDLE],
  coil: [X.coil, TOP],
  capacitor: [X.capacitor, MIDDLE],
  load: [X.lamp, BASE],
} satisfies Record<string, Point>

/** The end towards battery plus comes first, and for the coil the end at the switches. */
export const PINS: Record<keyof typeof AT, [Point, Point]> = {
  battery: [[X.battery, MIDDLE - 26], [X.battery, MIDDLE + 26]],
  upper: [[X.upper - 30, TOP], [X.upper + 30, TOP]],
  lower: [[X.node, MIDDLE - 30], [X.node, MIDDLE + 30]],
  coil: [[X.coil - 26, TOP], [X.coil + 26, TOP]],
  capacitor: [[X.capacitor, MIDDLE - 7], [X.capacitor, MIDDLE + 7]],
  load: [[X.lamp - 18, BASE], [X.lamp + 18, BASE]],
}

/** Wires join only where an end touches another wire or a pin. */
export const WIRES: Point[][] = [
  [PINS.battery[0], [X.battery, TOP], PINS.upper[0]],
  [PINS.upper[1], PINS.coil[0]],
  [[X.node, TOP], PINS.lower[0]],
  [PINS.coil[1], [X.riser, TOP], [X.riser, BASE], PINS.load[0]],
  [[X.capacitor, TOP], PINS.capacitor[0]],
  [PINS.battery[1], [X.battery, LOW], [X.lamp + 18, LOW], PINS.load[1]],
  [PINS.lower[1], [X.node, LOW]],
  [PINS.capacitor[1], [X.capacitor, LOW]],
]

/** Dots where three or more ends meet. */
export const JOINTS: Point[] = [[X.node, TOP], [X.node, LOW], [X.capacitor, TOP], [X.capacitor, LOW]]

const OUT: Point[] = [[X.riser, TOP], [X.riser, BASE], [X.lamp + 18, BASE], [X.lamp + 18, LOW]]
/** The way round the current takes with the switch on, and with its partner on. */
export const LOOPS: Record<'on' | 'off', Point[]> = {
  on: [[X.battery, MIDDLE], [X.battery, TOP], ...OUT, [X.battery, LOW], [X.battery, MIDDLE]],
  off: [[X.node, LOW], [X.node, TOP], ...OUT, [X.node, LOW]],
}

/* —— The linear supply —— */

export const LINEAR_BOARD = { width: 400, height: 122 }
const L = { top: 58, low: 112, battery: 30, pass: 150, riser: 262, lamp: 306, base: 78 }

export const LINEAR_AT = {
  battery: [L.battery, (L.top + L.low) / 2],
  pass: [L.pass, L.top],
  load: [L.lamp, L.base],
} satisfies Record<string, Point>

export const LINEAR_PINS: Record<keyof typeof LINEAR_AT, [Point, Point]> = {
  battery: [[L.battery, 65], [L.battery, 105]],
  pass: [[L.pass - 34, L.top], [L.pass + 34, L.top]],
  load: [[L.lamp - 12, L.base], [L.lamp + 12, L.base]],
}

export const LINEAR_WIRES: Point[][] = [
  [LINEAR_PINS.battery[0], [L.battery, L.top], LINEAR_PINS.pass[0]],
  [LINEAR_PINS.pass[1], [L.riser, L.top], [L.riser, L.base], LINEAR_PINS.load[0]],
  [LINEAR_PINS.battery[1], [L.battery, L.low], [L.lamp + 12, L.low], LINEAR_PINS.load[1]],
]

export const LINEAR_LOOP: Point[] = [
  [L.battery, 85], [L.battery, L.top], [L.riser, L.top], [L.riser, L.base], [L.lamp + 12, L.base], [L.lamp + 12, L.low],
  [L.battery, L.low], [L.battery, 85],
]
