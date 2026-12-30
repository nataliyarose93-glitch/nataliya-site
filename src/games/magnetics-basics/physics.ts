import { currentFor, fluxAt, fluxSwing, inductance, saturation, valley, type Core } from '../magnetics/physics.ts'

/** A finger-sized ferrite, the same one in the whole level. */
export const CORE: Core = {
  area: 20e-6,
  path: 40e-3,
  volume: 0.8e-6,
  window: { depth: 3e-3, height: 10e-3 },
  turnLength: 30e-3,
}

/** The winch motor runs on 5 V, made from a 12 V battery, 100 000 pulses a second. */
export const BATTERY = 12
export const MOTOR = 5
export const PERIOD = 10e-6
const OFF = 1 - MOTOR / BATTERY

export type Coil = { turns: number; gap: number }
export type Pull = {
  low: number
  peak: number
  /** Highest flux density of a period, T. */
  flux: number
  /** 1 where the inductance has fallen to half. */
  fill: number
  henries: number
  /** Current over one period, from the moment the switch turns on: [share of the period, A]. */
  wave: [number, number][]
}

/** One switching period with a load of `amps`. The coil is warm, 100 °C. */
export function pull({ turns, gap }: Coil, amps: number): Pull {
  const swing = fluxSwing(CORE, turns, MOTOR, OFF * PERIOD)
  const from = valley(CORE, turns, gap, amps, swing)
  const at = (b: number) => currentFor(CORE, turns, gap, b)
  const wave: [number, number][] = []
  for (let i = 0; i <= 10; i++) wave.push([((1 - OFF) * i) / 10, at(from + (swing * i) / 10)])
  for (let i = 1; i <= 10; i++) wave.push([1 - OFF + (OFF * i) / 10, at(from + swing * (1 - i / 10))])
  const flux = from + swing
  return { low: at(from), peak: at(flux), flux, fill: flux / saturation(), henries: inductance(CORE, turns, gap), wave }
}

/** What the core would hold at a current that does not change, T. */
export const holding = ({ turns, gap }: Coil, amps: number) => fluxAt(CORE, turns, gap, amps)
