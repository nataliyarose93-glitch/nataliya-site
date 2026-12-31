/**
 * Where everything in the leg sits. `sim/gate-drive/board.test.ts` joins these wires up and checks every pin
 * against the ngspice netlist in `sim/gate-drive/run.py`.
 */
import type { Place } from '../full-bridge/board'

export type Arm = 'upper' | 'lower'
export type Part =
  | 'bus' | 'load' | 'upper' | 'lower' | 'upperDiode' | 'lowerDiode'
  | 'upperDriver' | 'lowerDriver' | 'upperResistor' | 'lowerResistor' | 'upperGate' | 'lowerGate'

const TOP = 34
const LOW = 206
const X = { bus: 22, driver: 104, resistor: 116, gate: 182, leg: 200, diode: 236, load: 338 }
const NODE = 118
/** Top of each switch with its diode and driver. */
const AT: Record<Arm, number> = { upper: 46, lower: 134 }

export const BOARD = { width: 390, height: 232 }

const armPins = (arm: Arm) => {
  const y = AT[arm]
  return {
    switch: [[X.leg, y + 8], [X.leg, y + 42]],
    diode: [[X.diode, y + 36], [X.diode, y + 14]],
    driver: [[X.driver, y + 24], [X.driver, y + 50]],
    resistor: [[X.resistor, y + 24], [X.resistor + 30, y + 24]],
    gate: [[X.gate, y + 24], [X.leg, y + 46]],
  } satisfies Record<string, [Place, Place]>
}
const upper = armPins('upper')
const lower = armPins('lower')

/**
 * Current enters a switch at the first pin, its drain, and a diode at its anode. The bus gives current out of its
 * first pin, and the load out of its second. A gate is the pair of gate and source.
 */
export const PINS: Record<Part, [Place, Place]> = {
  bus: [[X.bus, 92], [X.bus, 150]],
  load: [[X.load, 184], [X.load, 140]],
  upper: upper.switch,
  lower: lower.switch,
  upperDiode: upper.diode,
  lowerDiode: lower.diode,
  upperDriver: upper.driver,
  lowerDriver: lower.driver,
  upperResistor: upper.resistor,
  lowerResistor: lower.resistor,
  upperGate: upper.gate,
  lowerGate: lower.gate,
}

const armWires = (arm: Arm): Place[][] => {
  const y = AT[arm]
  const p = armPins(arm)
  return [
    [[X.leg, y], [X.diode, y], p.diode[1]],
    [p.diode[0], [X.diode, y + 50], [X.leg, y + 50]],
    [p.driver[0], p.resistor[0]],
    [p.resistor[1], p.gate[0]],
    [p.driver[1], [X.leg, y + 50]],
  ]
}
export const WIRES: Place[][] = [
  [PINS.bus[0], [X.bus, TOP], [X.leg, TOP], upper.switch[0]],
  [upper.switch[1], lower.switch[0]],
  [lower.switch[1], [X.leg, LOW]],
  [PINS.bus[1], [X.bus, LOW], [X.load, LOW], PINS.load[0]],
  [PINS.load[1], [X.load, NODE], [X.leg, NODE]],
  ...armWires('upper'),
  ...armWires('lower'),
]
export const JOINTS: Place[] = [
  [X.leg, AT.upper], [X.leg, AT.upper + 50], [X.leg, NODE], [X.leg, AT.lower], [X.leg, AT.lower + 50], [X.leg, LOW],
]

/** Through the switch itself, or round it through its diode. */
const pass = (arm: Arm, diode: boolean): Place[] => {
  const y = AT[arm]
  return diode ? [[X.leg, y], [X.diode, y], [X.diode, y + 50], [X.leg, y + 50]] : [[X.leg, y], [X.leg, y + 50]]
}
/** The pieces that carry different currents. The upper one runs from the bus into the middle. */
export const flowOf = {
  load: [[X.leg, LOW], [X.load, LOW], [X.load, NODE], [X.leg, NODE]] as Place[],
  upper: (diode: boolean): Place[] => [[X.leg, LOW], [X.bus, LOW], [X.bus, TOP], [X.leg, TOP], ...pass('upper', diode), [X.leg, NODE]],
  lower: (diode: boolean): Place[] => [[X.leg, NODE], ...pass('lower', diode), [X.leg, LOW]],
  gate: (arm: Arm): Place[] => [armPins(arm).driver[0], armPins(arm).gate[0]],
}
/** Between drain and gate, inside the switch. Not a wire. */
export const innerPath = (arm: Arm): Place[] => {
  const y = AT[arm]
  return [[X.leg, y + 4], [X.gate - 8, y + 4], [X.gate - 8, y + 24]]
}
export const MIDDLE: Place = [X.leg, NODE]
