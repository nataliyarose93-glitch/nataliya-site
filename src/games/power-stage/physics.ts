/**
 * Physics of the level 13 game: the LLC of level 9 with another turns ratio, magnetising inductance
 * and resonant capacitor. No React here. `npm test` compares it with `sim/power-stage/reference.json`.
 */
import { FULL_LOAD_OHMS, readCurve, regulate, sweep, TURNS, VOUT, type Condition, type Curve } from '../llc/physics.ts'

export { FULL_LOAD_OHMS, VOUT }

/** Resonant inductance, leakage included. The same in the whole game. */
export const LR = 25e-6
/** Lowest and highest frequency of the drawing and of the search, Hz. */
export const RANGE: [number, number] = [32e3, 320e3]

export type Design = { ratio: number; lm: number; cr: number }
/** Frequencies the controller chip can make. */
export type Chip = { min: number; max: number }

/**
 * Level 9's model is written for 8 : 1. The tank only sees the load times the ratio squared, so
 * another ratio is the same tank with another load.
 */
export const curveOf = (d: Design, load: number): Curve => sweep({ lr: LR, cr: d.cr, lm: d.lm }, load * (TURNS / d.ratio) ** 2, ...RANGE)

export const voltsAt = (d: Design, vbus: number, curve: Curve, f: number) => (readCurve(curve, f).gain * vbus) / d.ratio

export type Outcome = {
  curve: Curve
  /** Where the chip ends up, at its limit when it cannot reach 48 V. */
  f: number
  volts: number
  /** Resonant current, A rms. */
  amps: number
  /** How far the top of the curve is above what this condition needs. Negative when it is out of reach. */
  margin: number
  end: 'ok' | 'fast' | 'slow' | 'gain'
}

export function outcome(d: Design, { vbus, load }: Condition, chip: Chip): Outcome {
  const curve = curveOf(d, load)
  const need = (d.ratio * VOUT) / vbus
  let top = 0
  for (let i = 1; i < curve.at.length; i++) if (curve.at[i].gain > curve.at[top].gain) top = i
  const margin = curve.at[top].gain / need - 1
  const settle = (f: number, end: Outcome['end']): Outcome => {
    const s = readCurve(curve, f)
    return { curve, f, volts: (s.gain * vbus) / d.ratio, amps: s.rms * vbus, margin, end }
  }
  if (readCurve(curve, chip.max).gain > need * 1.005) return settle(chip.max, 'fast')
  const f = regulate(curve, need)
  if (f !== undefined && f >= chip.min) return settle(f, 'ok')
  // Going slower only helps on the right of the summit.
  return margin < 0 && curve.f[top] >= chip.min ? settle(curve.f[top], 'gain') : settle(Math.max(chip.min, curve.f[top]), margin < 0 ? 'gain' : 'slow')
}
