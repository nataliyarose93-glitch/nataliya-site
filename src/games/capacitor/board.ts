/**
 * Where everything in the circuit sits. `sim/capacitor/board.test.ts` joins these wires up and checks that
 * every pin ends on the node it has in the ngspice netlist.
 */
import type { Point } from '../kit/drawing'

export const BOARD = { width: 384, height: 212 }
const TOP = 70
const LOW = 196
const MIDDLE = (TOP + LOW) / 2
export const X = { supply: 30, switch: 98, resistor: 172, capacitor: 250, computer: 346 }
const HALF = { switch: 30, resistor: 22, plates: 6, computer: 25 }

type Part = 'supply' | 'switch' | 'resistor' | 'capacitor' | 'computer'
export const AT: Record<Part, Point> = {
  supply: [X.supply, MIDDLE],
  switch: [X.switch, TOP],
  resistor: [X.resistor, TOP],
  capacitor: [X.capacitor, MIDDLE],
  computer: [X.computer, MIDDLE],
}

/** The end towards supply plus comes first. */
export const PINS: Record<Part, [Point, Point]> = {
  supply: [[X.supply, MIDDLE - 27], [X.supply, MIDDLE + 27]],
  switch: [[X.switch - HALF.switch, TOP], [X.switch + HALF.switch, TOP]],
  resistor: [[X.resistor - HALF.resistor, TOP], [X.resistor + HALF.resistor, TOP]],
  capacitor: [[X.capacitor, MIDDLE - HALF.plates], [X.capacitor, MIDDLE + HALF.plates]],
  computer: [[X.computer, MIDDLE - HALF.computer], [X.computer, MIDDLE + HALF.computer]],
}

export const WIRES: Point[][] = [
  [PINS.supply[0], [X.supply, TOP], PINS.switch[0]],
  [PINS.switch[1], PINS.resistor[0]],
  [PINS.resistor[1], [X.computer, TOP], PINS.computer[0]],
  [PINS.computer[1], [X.computer, LOW], [X.supply, LOW], PINS.supply[1]],
  [[X.capacitor, TOP], PINS.capacitor[0]],
  [PINS.capacitor[1], [X.capacitor, LOW]],
]
export const JOINTS: Point[] = [[X.capacitor, TOP], [X.capacitor, LOW]]

/** Pieces of the way round, written the way the current flows. */
export const FLOWS = {
  /** From the supply to where the capacitor branches off, and back. */
  supply: [[X.capacitor, LOW], [X.supply, LOW], [X.supply, TOP], [X.capacitor, TOP]],
  charge: [[X.capacitor, TOP], [X.capacitor, LOW]],
  computer: [[X.capacitor, TOP], [X.computer, TOP], [X.computer, LOW], [X.capacitor, LOW]],
  /** With the supply off, the capacitor feeds the computer. */
  feed: [[X.capacitor, LOW], [X.capacitor, TOP], [X.computer, TOP], [X.computer, LOW], [X.capacitor, LOW]],
} satisfies Record<string, Point[]>
export const LOOPS = {
  on: [[X.capacitor, LOW], [X.supply, LOW], [X.supply, TOP], [X.computer, TOP], [X.computer, LOW], [X.capacitor, LOW]],
  off: FLOWS.feed,
} satisfies Record<string, Point[]>
