import {
  acFactor,
  currentFor,
  fluxSwing,
  fullAt,
  inductance,
  lossDensity,
  packing,
  settle,
  thermalResistance,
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
}

const POINTS = 12

/** The part at one temperature, on mains of `vac` volts rms. */
export function look({ core, turns, gap, wire }: Part, vac: number, celsius: number): Look {
  const crest = (Math.SQRT2 * WATTS) / (EFFICIENCY * vac)
  const half: [number, number, number][] = []
  let ripple = 0
  let iron = 0
  let peak = 0
  let flux = 0
  let straight = 0
  const henries = inductance(core, turns, gap)
  for (let k = 0; k <= POINTS; k++) {
    const share = Math.sin((Math.PI * k) / (2 * POINTS))
    const volts = Math.SQRT2 * vac * share
    const swing = fluxSwing(core, turns, volts, (1 - volts / BUS) / FREQUENCY)
    const from = valley(core, turns, gap, crest * share, swing, celsius)
    const low = currentFor(core, turns, gap, from, celsius)
    const high = currentFor(core, turns, gap, from + swing, celsius)
    const weight = (k === 0 || k === POINTS ? 0.5 : 1) / POINTS
    ripple += (weight * (high - low) ** 2) / 12
    iron += weight * lossDensity(FREQUENCY, swing / 2) * core.volume
    straight = Math.max(straight, crest * share + (swing * turns * core.area) / henries / 2)
    if (high > peak) {
      peak = high
      flux = from + swing
    }
    half.push([k / (2 * POINTS), low, high])
  }
  const ohms = windingOhms(core, turns, wire, celsius)
  return {
    peak,
    flux,
    fill: flux / fullAt(core, gap, celsius),
    copper: (crest ** 2 / 2 + ripple * acFactor(core, turns, wire, FREQUENCY, celsius)) * ohms,
    iron,
    henries,
    straight,
    fits: packing(core, turns, wire).fits,
    band: [...half, ...half.slice(0, -1).reverse().map(([x, a, b]): [number, number, number] => [1 - x, a, b])],
  }
}

/** Where the temperature ends up if the part runs long enough. */
export const settled = (part: Part, vac: number, air = AIR) =>
  settle(part.core, air, (t) => {
    const { copper, iron } = look(part, vac, t)
    return copper + iron
  })

/** Where it is heading right now. */
export const heading = (part: Part, vac: number, celsius: number, air = AIR) => {
  const { copper, iron } = look(part, vac, celsius)
  return air + thermalResistance(part.core) * (copper + iron)
}
