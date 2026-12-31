/**
 * Where everything in the circuit sits. `sim/inductor/board.test.ts` joins these wires up and checks that
 * every pin ends on the node it has in the ngspice netlist, for every place the valve can go.
 */
import type { Point } from '../kit/drawing'
import type { Place } from './physics'

export const BOARD = { width: 384, height: 212 }
const TOP = 76
const LOW = 196
const MIDDLE = (TOP + LOW) / 2
/** The wire over the switch, where the valve can go too. */
const OVER = 28
export const X = { battery: 30, supply: 86, switch: 156, node: 228, coil: 290, lamp: 350 }
const HALF = { switch: 34, coil: 32, valve: 15 }
/** Where the wire over the switch leaves the rail, left and right. */
const SIDE = [X.switch - 46, X.switch + 46]

type Part = 'battery' | 'switch' | 'coil' | 'lamp'
export const AT: Record<Part, Point> = {
  battery: [X.battery, MIDDLE],
  switch: [X.switch, TOP],
  coil: [X.coil, TOP],
  lamp: [X.lamp, MIDDLE],
}

/** The end towards battery plus comes first. */
export const PINS: Record<Part, [Point, Point]> = {
  battery: [[X.battery, MIDDLE - 27], [X.battery, MIDDLE + 27]],
  switch: [[X.switch - HALF.switch, TOP], [X.switch + HALF.switch, TOP]],
  coil: [[X.coil - HALF.coil, TOP], [X.coil + HALF.coil, TOP]],
  lamp: [[X.lamp, MIDDLE - 22], [X.lamp, MIDDLE + 22]],
}

export const WIRES: Point[][] = [
  [PINS.battery[0], [X.battery, TOP], PINS.switch[0]],
  [PINS.switch[1], PINS.coil[0]],
  [PINS.coil[1], [X.lamp, TOP], PINS.lamp[0]],
  [PINS.lamp[1], [X.lamp, LOW], [X.battery, LOW], PINS.battery[1]],
]

/** The three places for the valve. The end that points to plus when the valve is `up` comes first. */
export const SLOTS: Record<Place, { at: Point; pins: [Point, Point]; wires: Point[][]; joints: Point[] }> = {
  supply: {
    at: [X.supply, MIDDLE],
    pins: [[X.supply, MIDDLE - HALF.valve], [X.supply, MIDDLE + HALF.valve]],
    wires: [
      [[X.supply, TOP], [X.supply, MIDDLE - HALF.valve]],
      [[X.supply, MIDDLE + HALF.valve], [X.supply, LOW]],
    ],
    joints: [[X.supply, TOP], [X.supply, LOW]],
  },
  switch: {
    at: [X.switch, OVER],
    pins: [[X.switch - HALF.valve, OVER], [X.switch + HALF.valve, OVER]],
    wires: [
      [[SIDE[0], TOP], [SIDE[0], OVER], [X.switch - HALF.valve, OVER]],
      [[X.switch + HALF.valve, OVER], [SIDE[1], OVER], [SIDE[1], TOP]],
    ],
    joints: [[SIDE[0], TOP], [SIDE[1], TOP]],
  },
  coil: {
    at: [X.node, MIDDLE],
    pins: [[X.node, MIDDLE - HALF.valve], [X.node, MIDDLE + HALF.valve]],
    wires: [
      [[X.node, TOP], [X.node, MIDDLE - HALF.valve]],
      [[X.node, MIDDLE + HALF.valve], [X.node, LOW]],
    ],
    joints: [[X.node, TOP], [X.node, LOW]],
  },
}

const aroundTo = (x: number): Point[] => [[X.battery, MIDDLE], [X.battery, TOP], [x, TOP], [x, LOW], [X.battery, LOW], [X.battery, MIDDLE]]
/** The ways round the current can take, written the way it flows. */
export const LOOPS = {
  closed: aroundTo(X.lamp),
  round: [[X.lamp, LOW], [X.node, LOW], [X.node, TOP], [X.lamp, TOP], [X.lamp, LOW]] as Point[],
  shortSupply: aroundTo(X.supply),
  shortCoil: aroundTo(X.node),
  stuck: [
    [X.battery, MIDDLE], [X.battery, TOP], [SIDE[0], TOP], [SIDE[0], OVER], [SIDE[1], OVER], [SIDE[1], TOP],
    [X.lamp, TOP], [X.lamp, LOW], [X.battery, LOW], [X.battery, MIDDLE],
  ] as Point[],
}
export type Loop = keyof typeof LOOPS
