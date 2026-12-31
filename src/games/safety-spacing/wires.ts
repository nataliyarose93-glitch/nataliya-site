/**
 * What each wire of the supply has against earth, for round 1 of the level 12 game. No React here.
 * `npm test` compares it with ngspice in `sim/safety-spacing/earth.json`.
 *
 * It assumes the usual supply: the neutral is earthed outside the house and close to earth voltage, and the
 * 48 V output has its negative wire on earth. Time is in half cycles of the mains.
 */
import { BUS, HALF_CYCLE, MAINS_PEAK } from '../pfc/physics.ts'
import { CAPACITOR } from '../spec/physics.ts'

export const OUTPUT = 48
const LOAD = 3000
/** The bus swings by this much around its mean, at twice the mains frequency. */
const SWING = (LOAD * HALF_CYCLE) / (2 * Math.PI * CAPACITOR * BUS)

export type Wires = { low: number; high: number; out: number }

/** While the live wire is negative, a diode of the bridge joins the bottom wire to it instead of the neutral. */
export function wiresAt(t: number): Wires {
  const low = Math.min(0, MAINS_PEAK * Math.sin(Math.PI * t))
  return { low, high: low + BUS - SWING * Math.sin(2 * Math.PI * t), out: OUTPUT }
}

/** Over whole mains cycles. */
export function rmsOf(wire: keyof Wires) {
  const n = 2000
  let sum = 0
  for (let i = 0; i < n; i++) sum += wiresAt((2 * i) / n)[wire] ** 2
  return Math.sqrt(sum / n)
}

/** `live`: people can reach a wire that is joined to the mains. `late`: the 48 V they plug in is on the wrong side. */
export type BorderFault = 'live' | 'late'
export const BORDERS: { name: string; x: number; fault?: BorderFault }[] = [
  { name: '整流桥后面', x: 113, fault: 'live' },
  { name: '母线电容后面', x: 213, fault: 'live' },
  { name: '变压器中间', x: 268 },
  { name: '48 V 的线上', x: 317, fault: 'late' },
]
