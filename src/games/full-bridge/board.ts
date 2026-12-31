/**
 * Where everything in the full bridge sits. `sim/full-bridge/board.test.ts` joins these wires up and checks
 * every pin against the ngspice netlist in `sim/bridge/run.py`. Wires that only cross get a hop.
 */
export type Place = [number, number]
export type SwitchName = 's1' | 's2' | 's3' | 's4'
/** The diode inside a switch, `d1` in `s1`. */
export type BodyName = 'd1' | 'd2' | 'd3' | 'd4'
type FixedPart = 'bus' | SwitchName | 'primary' | 'upperHalf' | 'lowerHalf' | 'upperDiode' | 'lowerDiode' | 'capacitor' | 'load'
export type Part = FixedPart | 'coil' | 'magnet' | BodyName

/** Which switch of a leg conducts. */
export type Arm = 'upper' | 'lower'
export type Half = 'upper' | 'lower'
export type Leg = 'left' | 'right'
export type Options = {
  /** Draws the diodes inside the switches, for a level in which they carry current. */
  bodies?: boolean
  /** An LLC has no coil behind its rectifier. */
  outputCoil?: boolean
  /** Draws what the primary takes for itself, its magnetising inductance, as a coil of its own beside the winding. */
  magnet?: boolean
}

const TOP = 30
const LOW = 196
const A = 96
const B = 130
const LEFT = 90
const CLOSE = 154
/** From a leg to the diodes beside it. */
const BESIDE = 27
const BUS = 26
/** Winding ends and the centre tap. */
const HIGH = 64
const TAP = 113
const DEEP = 162

/** `room` is extra length in the wire from the left leg to the transformer, for a resonant tank. */
export function board(room = 0, { bodies = false, outputCoil = true, magnet = false }: Options = {}) {
  const apart = bodies ? 26 : 0
  const RIGHT = CLOSE + apart
  const x = (at: number) => at + room + apart
  const turn = x(198)
  const beyond = (at: number) => x(at) + (magnet ? 38 : 0)
  const [primary, secondary, node, back] = [220, 252, 306, 324].map(beyond)
  const [capacitor, load] = (outputCoil ? [362, 398] : [346, 384]).map(beyond)
  const own = turn + 18
  const beside = { left: LEFT + BESIDE, right: RIGHT - BESIDE }

  /**
   * Current enters a switch, the coil and the load at the first pin. A winding has its dot at the first
   * pin and a diode its anode.
   */
  const pins: Record<FixedPart, [Place, Place]> & Partial<Record<Part, [Place, Place]>> = {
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
    ...(outputCoil ? { coil: [[node + 8, HIGH], [node + 44, HIGH]] } : {}),
    ...(magnet ? { magnet: [[own, HIGH], [own, DEEP]] } : {}),
    capacitor: [[capacitor, 123], [capacitor, 137]],
    load: [[load, 110], [load, 150]],
    ...(bodies
      ? {
          d1: [[beside.left, 71], [beside.left, 53]],
          d2: [[beside.left, 173], [beside.left, 155]],
          d3: [[beside.right, 71], [beside.right, 53]],
          d4: [[beside.right, 173], [beside.right, 155]],
        }
      : {}),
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
    [pins.upperDiode[1], pins.coil?.[0] ?? [load, HIGH]],
    [pins.lowerDiode[1], [node, DEEP], [node, HIGH]],
    [pins.coil?.[1] ?? [load, HIGH], [load, HIGH], pins.load[0]],
    [[capacitor, HIGH], pins.capacitor[0]],
    [[secondary, TAP], [back, TAP], [back, LOW], [load, LOW], pins.load[1]],
    [pins.capacitor[1], [capacitor, LOW]],
    ...(pins.d1 && pins.d2 && pins.d3 && pins.d4
      ? ([
          [[beside.left, TOP], pins.d1[1]],
          [pins.d1[0], [beside.left, A]],
          [[beside.left, A], pins.d2[1]],
          [pins.d2[0], [beside.left, LOW]],
          [[beside.right, TOP], pins.d3[1]],
          [pins.d3[0], [beside.right, B]],
          [[beside.right, B], pins.d4[1]],
          [pins.d4[0], [beside.right, LOW]],
          [[RIGHT, B], [beside.right, B]],
        ] as Place[][])
      : []),
  ]

  const joints: Place[] = [
    [LEFT, TOP], [LEFT, LOW], [LEFT, A], [RIGHT, B], [secondary, TAP], [node, HIGH], [capacitor, HIGH], [capacitor, LOW],
    ...(magnet ? ([[own, HIGH], [own, DEEP]] as Place[]) : []),
    ...(bodies
      ? ([[beside.left, TOP], [beside.left, A], [beside.left, LOW], [beside.right, TOP], [beside.right, B], [beside.right, LOW]] as Place[])
      : []),
  ]
  /** Here a level wire passes over an upright one without touching it. */
  const hops: Place[] = [[RIGHT, A], [node, TAP], ...(bodies ? [[beside.right, A] as Place] : [])]

  /** From the left leg through the transformer to the right leg. */
  const across: Place[] = [[LEFT, A], [turn, A], [turn, HIGH], [primary, HIGH], [primary, DEEP], [turn, DEEP], [turn, B], [RIGHT, B]]
  const rail = (arm: Arm) => (arm === 'upper' ? TOP : LOW)

  const wayRound = (left: Arm, right: Arm, reverse: boolean, diodes: Leg[]) => ({
    // In these legs it goes through the diode instead of the switch.
    l: diodes.includes('left') ? beside.left : LEFT,
    r: diodes.includes('right') ? beside.right : RIGHT,
    around: (left === right ? [] : [[BUS, rail(right)], [BUS, rail(left)]]) as Place[],
    back: left === right ? reverse : (left === 'lower') !== reverse,
  })
  /**
   * The way round the primary current takes. With different arms it passes the bus, and `reverse` sends it
   * back into the bus. With the same arm in both legs it circles, and `reverse` says which way.
   */
  const primaryLoop = (left: Arm, right: Arm, reverse = false, diodes: Leg[] = []): Place[] => {
    const { l, r, around, back } = wayRound(left, right, reverse, diodes)
    const loop: Place[] = [[l, rail(left)], [l, A], ...across.slice(1), [r, B], [r, rail(right)], ...around, [l, rail(left)]]
    return back ? loop.reverse() : loop
  }
  /** The part of that loop which carries the whole current when there is a `magnet`: outside, from one end of it to the other. */
  const outerPath = (left: Arm, right: Arm, reverse = false, diodes: Leg[] = []): Place[] => {
    const { l, r, around, back } = wayRound(left, right, reverse, diodes)
    const path: Place[] = [
      [own, DEEP], [turn, DEEP], [turn, B], [r, B], [r, rail(right)], ...around, [l, rail(left)], [l, A], [turn, A], [turn, HIGH], [own, HIGH],
    ]
    return back ? path.reverse() : path
  }
  /** Down through each branch of the split. */
  const branches: Record<'magnet' | 'winding', Place[]> = {
    magnet: [[own, HIGH], [own, DEEP]],
    winding: [[own, HIGH], [primary, HIGH], [primary, DEEP], [own, DEEP]],
  }
  /** From bus to bus through one leg. An arm whose diode can't turn off in time conducts there, not in its switch. */
  const shortLoop = (leg: Leg, diode?: Arm): Place[] => {
    const [at, level] = leg === 'left' ? [LEFT, A] : [RIGHT, B]
    const up = diode === 'upper' ? beside[leg] : at
    const down = diode === 'lower' ? beside[leg] : at
    // Without a diode there is no corner here. A doubled point would shift the dots after it.
    const over: Place[] = up === down ? [] : [[up, level], [down, level]]
    return [[BUS, TOP], [up, TOP], ...over, [down, LOW], [BUS, LOW], [BUS, TOP]]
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
    width: load + 26,
    height: 212,
    core: primary + 16,
    pins, wires, link, joints, hops, primaryLoop, outerPath, branches, shortLoop, halfPath, outputFlows,
  }
}

export const lengthOf = (path: Place[]) =>
  path.slice(1).reduce((sum, [x, y], i) => sum + Math.abs(x - path[i][0]) + Math.abs(y - path[i][1]), 0)

/**
 * Width of the dots for a current. One rising formula for the whole drawing, so a larger current never gets
 * smaller dots: 1 A is 3 wide, 8 A is 5 and 62 A is 8. It is not to scale.
 */
export const dotWidth = (amps: number) => 3.1 * Math.abs(amps) ** 0.23
