/**
 * Where everything sits in the circuit of round 1: the supply of level 6, then the isolated stage as closed
 * boxes, then 48 V. `sim/safety-spacing/earth.test.ts` joins the wires up and compares them with the netlist.
 */
export type Point = [number, number]
export type Part =
  | 'mains' | 'd1' | 'd2' | 'd3' | 'd4' | 'coil' | 'switch' | 'valve' | 'capacitor' | 'primary' | 'secondary' | 'plug' | 'neutral' | 'earthed'

export const VIEW = { width: 390, height: 214 }
export const TOP = 74
export const LOW = 176
export const MIDDLE = 125
export const AT = { a: 20, mains: 48, n: 80, b: 100, coil: 133, x: 160, valve: 180, capacitor: 200, chop: 239, join: 297, earth: 330, plug: 344 }
const HALF_BOX = 15

/** Ends of a part. A diode conducts from the first to the second. */
const upright = (x: number, y: number): [Point, Point] => [[x, y + 11], [x, y - 11]]
export const PINS: Record<Part, Point[]> = {
  mains: [[AT.mains - 15, MIDDLE], [AT.mains + 15, MIDDLE]],
  d1: upright(AT.a, 99),
  d2: upright(AT.b, 99),
  d3: upright(AT.a, 151),
  d4: upright(AT.b, 151),
  coil: [[AT.coil - 15, TOP], [AT.coil + 15, TOP]],
  switch: [[AT.x, MIDDLE - 20], [AT.x, MIDDLE + 20]],
  valve: [[AT.valve - 10, TOP], [AT.valve + 10, TOP]],
  capacitor: [[AT.capacitor, MIDDLE - 7], [AT.capacitor, MIDDLE + 7]],
  primary: [[AT.chop - HALF_BOX, TOP], [AT.chop - HALF_BOX, LOW]],
  secondary: [[AT.join + HALF_BOX, TOP], [AT.join + HALF_BOX, LOW]],
  plug: [[AT.plug, MIDDLE - 14], [AT.plug, MIDDLE + 14]],
  neutral: [[AT.n, MIDDLE + 14]],
  earthed: [[AT.earth, LOW + 12]],
}

export const WIRES: Point[][] = [
  [PINS.mains[0], [AT.a, MIDDLE]],
  [PINS.mains[1], [AT.b, MIDDLE]],
  [[AT.n, MIDDLE], PINS.neutral[0]],
  [PINS.d3[1], PINS.d1[0]],
  [PINS.d4[1], PINS.d2[0]],
  [PINS.d1[1], [AT.a, TOP], PINS.coil[0]],
  [PINS.d2[1], [AT.b, TOP]],
  [PINS.coil[1], PINS.valve[0]],
  [[AT.x, TOP], PINS.switch[0]],
  [PINS.valve[1], PINS.primary[0]],
  [[AT.capacitor, TOP], PINS.capacitor[0]],
  [PINS.d3[0], [AT.a, LOW], PINS.primary[1]],
  [PINS.d4[0], [AT.b, LOW]],
  [PINS.switch[1], [AT.x, LOW]],
  [PINS.capacitor[1], [AT.capacitor, LOW]],
  [PINS.secondary[0], [AT.plug, TOP], PINS.plug[0]],
  [PINS.secondary[1], [AT.plug, LOW], PINS.plug[1]],
  [[AT.earth, LOW], PINS.earthed[0]],
]

export const JOINTS: Point[] = [
  [AT.a, MIDDLE], [AT.n, MIDDLE], [AT.b, MIDDLE], [AT.b, TOP], [AT.b, LOW], [AT.x, TOP], [AT.x, LOW], [AT.capacitor, TOP], [AT.capacitor, LOW], [AT.earth, LOW],
]
