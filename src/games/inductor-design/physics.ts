import {
  acFactor,
  currentFor,
  fluxSwing,
  fullAt,
  inductance,
  lossDensity,
  packing,
  settle,
  valley,
  windingOhms,
  type Core,
} from '../magnetics/physics.ts'

/** One of the two halves of a 3 kW PFC stage. The values show the trade-off; they are no design. */
export const WATTS = 1500
export const EFFICIENCY = 0.97
export const BUS = 400
export const FREQUENCY = 100e3
/** Air inside the case on a hot day, °C. */
export const AIR = 45

const LEG = { area: 196e-6, turnLength: 75.5e-3 }
export const TALL: Core = { ...LEG, path: 88e-3, volume: 17.3e-6, window: { depth: 6.5e-3, height: 22e-3 } }
/** The same leg in a case that is 5.5 mm lower. */
export const LOW: Core = { ...LEG, path: 77e-3, volume: 15.1e-6, window: { depth: 6.5e-3, height: 16.5e-3 } }

export type Part = { core: Core; turns: number; gap: number; wire: number }

/** One moment of the mains half-wave, held still for a few switching periods. */
export type Instant = {
  /** Mains voltage, V, and the average current it goes with, A. */
  volts: number
  mean: number
  /** Lowest and highest flux density, T, and the currents that go with them, A. */
  from: number
  to: number
  low: number
  high: number
  /** Share of the period with the switch on, and with the coil emptying into the bus. The rest is idle. */
  on: number
  fall: number
}

export type Look = {
  /** Highest current of a mains half-wave, A, and the flux density that goes with it. */
  peak: number
  flux: number
  fill: number
  /** Losses averaged over the mains, W. */
  copper: number
  iron: number
  henries: number
  /** Highest current if the core never saturated, A. */
  straight: number
  fits: boolean
  /** [share of the mains half-wave, lowest A, highest A]. */
  band: [number, number, number][]
  /** The moment of the highest current, and where in the half-wave it is. */
  worst: Instant
  at: number
}

const POINTS = 12

/** Average current while the flux density goes from 0 to `top` in a straight line, A. */
function meanUpTo({ core, turns, gap }: Part, top: number, celsius: number) {
  const STEPS = 8
  let sum = 0
  for (let i = 0; i <= STEPS; i++) sum += (i === 0 || i === STEPS ? 1 : i % 2 ? 4 : 2) * currentFor(core, turns, gap, (top * i) / STEPS, celsius)
  return sum / (3 * STEPS)
}

/** The controller holds the average current at `mean`. The diode keeps the current from turning round. */
export function instant(part: Part, volts: number, mean: number, celsius: number): Instant {
  const { core, turns, gap } = part
  const duty = 1 - volts / BUS
  const swing = fluxSwing(core, turns, volts, duty / FREQUENCY)
  const from = valley(core, turns, gap, mean, swing, celsius)
  if (from >= 0) {
    return {
      volts, mean, from, to: from + swing, on: duty, fall: 1 - duty,
      low: currentFor(core, turns, gap, from, celsius), high: currentFor(core, turns, gap, from + swing, celsius),
    }
  }
  // Too little current for the swing: the coil runs empty, and the switch is on for a shorter time.
  let [lo, hi] = [0, 1]
  for (let i = 0; i < 24; i++) {
    const k = (lo + hi) / 2
    if (k * meanUpTo(part, k * swing, celsius) < mean) lo = k
    else hi = k
  }
  return { volts, mean, from: 0, to: hi * swing, on: hi * duty, fall: hi * (1 - duty), low: 0, high: currentFor(core, turns, gap, hi * swing, celsius) }
}

/** The part at one temperature, on mains of `vac` volts rms, while it passes on `watts`. */
export function look(part: Part, vac: number, celsius: number, watts = WATTS): Look {
  const { core, turns, gap, wire } = part
  const crest = (Math.SQRT2 * watts) / (EFFICIENCY * vac)
  const half: [number, number, number][] = []
  let ripple = 0
  let iron = 0
  let straight = 0
  let worst: Instant | undefined
  let at = 0
  const henries = inductance(core, turns, gap)
  for (let k = 0; k <= POINTS; k++) {
    const share = Math.sin((Math.PI * k) / (2 * POINTS))
    const i = instant(part, Math.SQRT2 * vac * share, crest * share, celsius)
    const swing = i.to - i.from
    const busy = i.on + i.fall
    const weight = (k === 0 || k === POINTS ? 0.5 : 1) / POINTS
    // The square of the triangle, less that of its average.
    ripple += weight * ((busy * (i.low ** 2 + i.low * i.high + i.high ** 2)) / 3 - i.mean ** 2)
    // One swing in a shorter time costs what it would at a higher frequency, and then the coil rests.
    if (busy > 0) iron += weight * busy * lossDensity(FREQUENCY / busy, swing / 2) * core.volume
    straight = Math.max(straight, (i.from === 0 ? 0 : i.mean) + ((swing * turns * core.area) / henries) * (i.from === 0 ? 1 : 0.5))
    if (!worst || i.high > worst.high) {
      worst = i
      at = k / (2 * POINTS)
    }
    half.push([k / (2 * POINTS), i.low, i.high])
  }
  const ohms = windingOhms(core, turns, wire, celsius)
  return {
    peak: worst!.high,
    flux: worst!.to,
    fill: worst!.to / fullAt(core, gap, celsius),
    copper: (crest ** 2 / 2 + Math.max(0, ripple) * acFactor(core, turns, wire, FREQUENCY, celsius)) * ohms,
    iron,
    henries,
    straight,
    fits: packing(core, turns, wire).fits,
    band: [...half, ...half.slice(0, -1).reverse().map(([x, a, b]): [number, number, number] => [1 - x, a, b])],
    worst: worst!,
    at,
  }
}

/** Where the temperature ends up if the part runs long enough. */
export const settled = (part: Part, vac: number, watts = WATTS, air = AIR) =>
  settle(part.core, air, (t) => {
    const { copper, iron } = look(part, vac, t, watts)
    return copper + iron
  })

