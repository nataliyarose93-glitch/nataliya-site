/**
 * Where everything in the full bridge sits. `sim/full-bridge/board.test.ts` joins these wires up and checks
 * every pin against the ngspice netlist in `sim/bridge/run.py`. Wires that only cross get a hop.
 */
export type Place = [number, number]
export type SwitchName = 's1' | 's2' | 's3' | 's4'
export type Part =
  | 'bus' | SwitchName | 'primary' | 'upperHalf' | 'lowerHalf' | 'upperDiode' | 'lowerDiode' | 'coil' | 'capacitor' | 'load'

/** Which switch of a leg conducts. */
export type Arm = 'upper' | 'lower'
export type Half = 'upper' | 'lower'

const TOP = 30
const LOW = 196
const A = 96
const B = 130
const LEFT = 90
const RIGHT = 154
const BUS = 26
/** Winding ends and the centre tap. */
const HIGH = 64
const TAP = 113
const DEEP = 162

/** `room` is extra length in the wire from the left leg to the transformer, for a resonant tank. */
export function board(room = 0) {
  const x = (at: number) => at + room
  const [turn, primary, secondary, node, back, capacitor, load] = [198, 220, 252, 306, 324, 362, 398].map(x)

  /**
   * Current enters a switch, the coil and the load at the first pin. A winding has its dot at the first
   * pin and a diode its anode.
   */
  const pins: Record<Part, [Place, Place]> = {
    bus: [[BUS, 84], [BUS, 142]],
    s1: [[LEFT, 40], [LEFT, 84]],
    s2: [[LEFT, 142], [LEFT, 186]],
    s3: [[RIGHT, 40], [RIGHT, 84]],
    s4: [[RIGHT, 142], [RIGHT, 186]],
    primary: [[primary, HIGH], [primary, DEEP]],
    upperHalf: [[secondary, HIGH], [secondary, TAP]],
    lowerHalf: [[secondary, TAP], [secondary, DEEP]],
    upperDiode: [[secondary + 18, HIGH], [secondary + 40, HIGH]],
    lowerDiode: [[secondary + 18, DEEP], [secondary + 40, DEEP]],
    coil: [[node + 8, HIGH], [node + 44, HIGH]],
    capacitor: [[capacitor, 123], [capacitor, 137]],
    load: [[load, 110], [load, 150]],
  }
  /** The stretch of wire from the left leg that a tank can take the place of. */
  const link: [Place, Place] = [[RIGHT + 16, A], [turn, A]]

  const wires: Place[][] = [
    [pins.bus[0], [BUS, TOP], [RIGHT, TOP], pins.s3[0]],
    [[LEFT, TOP], pins.s1[0]],
    [pins.s1[1], pins.s2[0]],
    [pins.s3[1], pins.s4[0]],
    [pins.s2[1], [LEFT, LOW]],
    [pins.bus[1], [BUS, LOW], [RIGHT, LOW], pins.s4[1]],
    [[LEFT, A], link[0]],
    link,
    [link[1], [turn, HIGH], pins.primary[0]],
    [[RIGHT, B], [turn, B], [turn, DEEP], pins.primary[1]],
    [pins.upperHalf[0], pins.upperDiode[0]],
    [pins.lowerHalf[1], pins.lowerDiode[0]],
    [pins.upperDiode[1], pins.coil[0]],
    [pins.lowerDiode[1], [node, DEEP], [node, HIGH]],
    [pins.coil[1], [load, HIGH], pins.load[0]],
    [[capacitor, HIGH], pins.capacitor[0]],
    [[secondary, TAP], [back, TAP], [back, LOW], [load, LOW], pins.load[1]],
    [pins.capacitor[1], [capacitor, LOW]],
  ]

  const joints: Place[] = [
    [LEFT, TOP], [LEFT, LOW], [LEFT, A], [RIGHT, B], [secondary, TAP], [node, HIGH], [capacitor, HIGH], [capacitor, LOW],
  ]
  /** Here a level wire passes over an upright one without touching it. */
  const hops: Place[] = [[RIGHT, A], [node, TAP]]

  /** From the left leg through the transformer to the right leg. */
  const across: Place[] = [[LEFT, A], [turn, A], [turn, HIGH], [primary, HIGH], [primary, DEEP], [turn, DEEP], [turn, B], [RIGHT, B]]
  const rail = (arm: Arm) => (arm === 'upper' ? TOP : LOW)

  /**
   * The way round the primary current takes. With different arms it passes the bus, and `reverse` sends it
   * back into the bus. With the same arm in both legs it circles, and `reverse` says which way.
   */
  const primaryLoop = (left: Arm, right: Arm, reverse = false): Place[] => {
    const around: Place[] =
      left === right ? [] : [[BUS, rail(right)], [BUS, rail(left)]]
    const loop: Place[] = [[LEFT, rail(left)], ...across, [RIGHT, rail(right)], ...around, [LEFT, rail(left)]]
    return (left === right ? reverse : (left === 'lower') !== reverse) ? loop.reverse() : loop
  }
  /** Straight from bus to bus through one leg. */
  const shortLoop = (leg: 'left' | 'right'): Place[] => {
    const at = leg === 'left' ? LEFT : RIGHT
    return [[BUS, TOP], [at, TOP], [at, LOW], [BUS, LOW], [BUS, TOP]]
  }
  /** From the centre tap through one half of the secondary and its diode. */
  const halfPath = (half: Half): Place[] =>
    half === 'upper'
      ? [[secondary, TAP], [secondary, HIGH], [node, HIGH]]
      : [[secondary, TAP], [secondary, DEEP], [node, DEEP], [node, HIGH]]
  /**
   * The output side in the pieces that carry different currents: the coil's as far as the capacitor and back
   * to the centre tap, what the capacitor takes or gives, and the steady rest through the load.
   */
  const outputFlows: Record<'coil' | 'back' | 'capacitor' | 'load', Place[]> = {
    coil: [[node, HIGH], [capacitor, HIGH]],
    back: [[capacitor, LOW], [back, LOW], [back, TAP], [secondary, TAP]],
    capacitor: [[capacitor, HIGH], [capacitor, LOW]],
    load: [[capacitor, HIGH], [load, HIGH], [load, LOW], [capacitor, LOW]],
  }

  return {
    width: x(424),
    height: 212,
    core: primary + 16,
    pins, wires, link, joints, hops, primaryLoop, shortLoop, halfPath, outputFlows,
  }
}

export const lengthOf = (path: Place[]) =>
  path.slice(1).reduce((sum, [x, y], i) => sum + Math.abs(x - path[i][0]) + Math.abs(y - path[i][1]), 0)

/**
 * Width of the dots for a current. One rising formula for the whole drawing, so a larger current never gets
 * smaller dots: 1 A is 3 wide, 8 A is 5 and 62 A is 8. It is not to scale.
 */
export const dotWidth = (amps: number) => 3.1 * Math.abs(amps) ** 0.23
