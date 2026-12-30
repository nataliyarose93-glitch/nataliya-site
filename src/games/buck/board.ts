/**
 * Where everything in the circuit sits. `sim/buck/physics.test.ts` joins these wires up and
 * checks that every pin ends on the node it has in the ngspice netlist.
 */
import type { Spot } from './physics.ts'

export type Net = 'plus' | 'x' | 'out' | '0'
export type Point = [number, number]

export const BOARD = { width: 390, height: 224 }
export const TILE = { width: 68, height: 62 }

const TOP = 62
const LOW = 200
const AT = { battery: 30, in: 104, x: 178, out: 252, capacitor: 310, load: 352 }
const MIDDLE = 131

export const SPOT_AT: Record<Spot, Point> = { in: [AT.in, TOP], out: [AT.out, TOP], low: [AT.x, MIDDLE] }

/** Ends of a part: the first one faces the battery side, `x` for the part that leads to the load. */
export const PINS: Record<Spot | 'battery' | 'capacitor' | 'load', [Point, Point]> = {
  in: [[AT.in - TILE.width / 2, TOP], [AT.in + TILE.width / 2, TOP]],
  out: [[AT.out - TILE.width / 2, TOP], [AT.out + TILE.width / 2, TOP]],
  low: [[AT.x, MIDDLE + TILE.height / 2], [AT.x, MIDDLE - TILE.height / 2]],
  battery: [[AT.battery, 104], [AT.battery, 158]],
  capacitor: [[AT.capacitor, 122], [AT.capacitor, 138]],
  load: [[AT.load, 107], [AT.load, 155]],
}

/** Wires join only where an end touches another wire or a pin. */
export const WIRES: Point[][] = [
  [PINS.battery[0], [AT.battery, TOP], PINS.in[0]],
  [PINS.in[1], PINS.out[0]],
  [[AT.x, TOP], PINS.low[1]],
  [PINS.out[1], [AT.load, TOP], PINS.load[0]],
  [[AT.capacitor, TOP], PINS.capacitor[0]],
  [PINS.battery[1], [AT.battery, LOW], [AT.load, LOW], PINS.load[1]],
  [PINS.low[0], [AT.x, LOW]],
  [PINS.capacitor[1], [AT.capacitor, LOW]],
]

/** Dots where three or more ends meet. */
export const JOINTS: Point[] = [[AT.x, TOP], [AT.x, LOW], [AT.capacitor, TOP], [AT.capacitor, LOW]]

/** The way current takes along each arm, from the battery side to the load side. */
export const ARMS: Record<Spot | 'capacitor' | 'load', Point[]> = {
  in: [[AT.battery, MIDDLE], [AT.battery, TOP], [AT.x, TOP]],
  out: [[AT.x, TOP], [AT.capacitor, TOP]],
  low: [[AT.x, LOW], [AT.x, TOP]],
  capacitor: [[AT.capacitor, TOP], [AT.capacitor, LOW]],
  load: [[AT.capacitor, TOP], [AT.load, TOP], [AT.load, LOW], [AT.capacitor, LOW]],
}
/** Along the bottom, back to where the arm began. */
export const RETURNS: Partial<Record<keyof typeof ARMS, Point[]>> = {
  in: [[AT.x, LOW], [AT.battery, LOW], [AT.battery, MIDDLE]],
  out: [[AT.capacitor, LOW], [AT.x, LOW]],
}

/**
 * Width of the dots for a current. One rule for every branch, so more current never looks like less: from
 * nothing, over the tenths of an amp in a buck, to the 19 A of a boost pushed far beyond its limit.
 */
export const dotSize = (amps: number) => {
  const a = Math.abs(amps)
  return Math.min(13, 2.5 * Math.min(1, a / 0.05) + 2.3 * Math.sqrt(a))
}
