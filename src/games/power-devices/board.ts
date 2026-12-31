/**
 * Where everything in the boost stage sits. `sim/power-devices/board.test.ts` joins these wires up and checks
 * every pin against the ngspice netlist in `sim/power-devices/run.py`.
 */
import type { Place } from '../full-bridge/board'

export type Part = 'input' | 'coil' | 'switch' | 'diode' | 'capacitor' | 'load'

const TOP = 50
const LOW = 188
const X = { input: 28, coil: 96, switch: 194, diode: 244, capacitor: 296, load: 350 }

export const BOARD = { width: 390, height: 218 }

/** Current enters at the first pin, except at the input, which gives it out there. The diode's is its anode. */
export const PINS: Record<Part, [Place, Place]> = {
  input: [[X.input, 90], [X.input, 148]],
  coil: [[X.coil - 28, TOP], [X.coil + 28, TOP]],
  switch: [[X.switch, 98], [X.switch, 144]],
  diode: [[X.diode - 11, TOP], [X.diode + 11, TOP]],
  capacitor: [[X.capacitor, 114], [X.capacitor, 128]],
  load: [[X.load, 101], [X.load, 141]],
}

export const WIRES: Place[][] = [
  [PINS.input[0], [X.input, TOP], PINS.coil[0]],
  [PINS.coil[1], PINS.diode[0]],
  [[X.switch, TOP], PINS.switch[0]],
  [PINS.diode[1], [X.load, TOP], PINS.load[0]],
  [[X.capacitor, TOP], PINS.capacitor[0]],
  [PINS.input[1], [X.input, LOW], [X.load, LOW], PINS.load[1]],
  [PINS.switch[1], [X.switch, LOW]],
  [PINS.capacitor[1], [X.capacitor, LOW]],
]

export const JOINTS: Place[] = [[X.switch, TOP], [X.switch, LOW], [X.capacitor, TOP], [X.capacitor, LOW]]

/** The pieces that carry different currents, each the way its current flows. */
export const FLOWS: Record<'coil' | 'switch' | 'diode' | 'back' | 'capacitor' | 'load', Place[]> = {
  coil: [[X.switch, LOW], [X.input, LOW], [X.input, TOP], [X.switch, TOP]],
  switch: [[X.switch, TOP], [X.switch, LOW]],
  diode: [[X.switch, TOP], [X.capacitor, TOP]],
  back: [[X.capacitor, LOW], [X.switch, LOW]],
  capacitor: [[X.capacitor, TOP], [X.capacitor, LOW]],
  load: [[X.capacitor, TOP], [X.load, TOP], [X.load, LOW], [X.capacitor, LOW]],
}
