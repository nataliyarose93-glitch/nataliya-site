/**
 * Where everything in the flyback sits. `sim/flyback/board.test.ts` joins these wires up and checks every pin
 * against the ngspice netlist in `sim/flyback/run.py`.
 */
import type { Place } from '../full-bridge/board'

export type Part = 'bus' | 'primary' | 'switch' | 'secondary' | 'diode' | 'capacitor' | 'load'

const TOP = 46
const LOW = 190
const X = { bus: 26, primary: 150, core: 172, secondary: 194, diode: 236, capacitor: 296, load: 346 }
const HIGH = 58
const DEEP = 122

export const BOARD = { width: 388, height: 210, core: X.core, high: HIGH, deep: DEEP, low: LOW }

/** Current enters at the first pin, except at the bus. That pin is also a winding's dot and the diode's anode. */
export const PINS: Record<Part, [Place, Place]> = {
  bus: [[X.bus, 90], [X.bus, 148]],
  primary: [[X.primary, HIGH], [X.primary, DEEP]],
  switch: [[X.primary, 136], [X.primary, 180]],
  secondary: [[X.secondary, DEEP], [X.secondary, HIGH]],
  diode: [[X.diode - 11, TOP], [X.diode + 11, TOP]],
  capacitor: [[X.capacitor, 111], [X.capacitor, 125]],
  load: [[X.load, 98], [X.load, 138]],
}

/** The two sides have no wire in common. */
export const WIRES: Place[][] = [
  [PINS.bus[0], [X.bus, TOP], [X.primary, TOP], PINS.primary[0]],
  [PINS.primary[1], PINS.switch[0]],
  [PINS.switch[1], [X.primary, LOW], [X.bus, LOW], PINS.bus[1]],
  [PINS.secondary[1], [X.secondary, TOP], PINS.diode[0]],
  [PINS.diode[1], [X.load, TOP], PINS.load[0]],
  [[X.capacitor, TOP], PINS.capacitor[0]],
  [PINS.secondary[0], [X.secondary, LOW], [X.load, LOW], PINS.load[1]],
  [PINS.capacitor[1], [X.capacitor, LOW]],
]

export const JOINTS: Place[] = [[X.capacitor, TOP], [X.capacitor, LOW]]

/** The pieces that carry different currents, each the way its current flows. */
export const FLOWS: Record<'store' | 'release' | 'capacitor' | 'load', Place[]> = {
  store: [[X.bus, LOW], [X.bus, TOP], [X.primary, TOP], [X.primary, LOW], [X.bus, LOW]],
  release: [[X.capacitor, LOW], [X.secondary, LOW], [X.secondary, TOP], [X.capacitor, TOP]],
  capacitor: [[X.capacitor, TOP], [X.capacitor, LOW]],
  load: [[X.capacitor, TOP], [X.load, TOP], [X.load, LOW], [X.capacitor, LOW]],
}
