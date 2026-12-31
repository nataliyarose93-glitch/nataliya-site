/** What the player has to reach in level 9, and what goes wrong first. Limits are those of this example. */
import { curveOf, tankOf, type Parts, type Setting } from './cycle.ts'
import { neededGain, readCurve, regulate, SOFT_VOLTS, softEdge, TURNS, voltsAtTurnOn, type Condition } from './physics.ts'

export const LOW = 46
export const HIGH = 50
/** The frequency has to stay this much above the one where the switches start to fail. */
export const CLEAR = 1.12

export const FARADS: [number, number] = [47e-9, 220e-9]
export const HERTZ: [number, number] = [38e3, 190e3]
export const NIGHT: Condition = { vbus: 420, load: 0.1 }
/** The mains has just failed and nobody has done anything about it. Down to the summit the output stays below 58 V. */
export const FALLEN: Setting = { vbus: 250, load: 1, f: 110e3, cr: 100e-9 }

/** Lowest frequency at which the switch voltage still reaches zero in time. */
export function edgeOf(s: Omit<Setting, 'f'>) {
  const curve = curveOf(s)
  const tank = tankOf(s.cr, s.lm)
  let soft = softEdge(tank, curve, s.vbus)
  let hard = Math.max(curve.f[0], soft - (curve.f[1] - curve.f[0]))
  for (let n = 0; n < 8; n++) {
    const mid = (soft + hard) / 2
    if (voltsAtTurnOn(tank, readCurve(curve, mid), s.vbus) > SOFT_VOLTS) hard = mid
    else soft = mid
  }
  return soft
}
export const voltsAt = (s: Setting) => (readCurve(curveOf(s), s.f).gain * s.vbus) / (s.ratio ?? TURNS)

/* —— Round 2: the player is the controller —— */

/** The mains is out and the bus has fallen, then it is back, with little to do. Each starts from the frequency before. */
export const CALLS: { world: Condition; from: number }[] = [
  { world: { vbus: 300, load: 1 }, from: 110e3 },
  { world: NIGHT, from: 95e3 },
]
export type Slip = 'hard' | 'low' | 'high'
/** The danger to the switches comes first: the right voltage on the wrong side of the summit is no win. */
export function slipOf(s: Setting): Slip | undefined {
  if (s.f < edgeOf(s)) return 'hard'
  const volts = voltsAt(s)
  return volts < LOW ? 'low' : volts > HIGH ? 'high' : undefined
}

/* —— Round 3: a controller finds the frequency, the player picks the capacitor —— */

export type Job = { outage: number; fMin: number; fMax: number }
export const FIRST_JOB: Job = { outage: 255, fMin: 52e3, fMax: 150e3 }
/**
 * Per step, and another set for another try. The one that passed the step before never passes: the first job needs
 * a middling one, then a small one, then a large one.
 */
export const NEW_JOBS: Job[][] = [
  [{ outage: 300, fMin: 75e3, fMax: 150e3 }, { outage: 290, fMin: 72e3, fMax: 150e3 }],
  [{ outage: 235, fMin: 44e3, fMax: 150e3 }, { outage: 240, fMin: 44e3, fMax: 150e3 }],
]
export const outageOf = (job: Job): Condition => ({ vbus: job.outage, load: 1 })

/** Where a controller ends that comes down from the highest frequency until the output is right. */
export function steer(parts: Parts, world: Condition, { fMin, fMax }: Pick<Job, 'fMin' | 'fMax'>) {
  const curve = curveOf({ ...parts, load: world.load })
  const need = neededGain(world.vbus, parts.ratio)
  if (readCurve(curve, fMax).gain > need) return fMax
  return Math.max(fMin, regulate(curve, need) ?? fMin)
}

export type Trouble = 'over' | 'low' | 'near' | 'high'
export type Outcome = { trouble?: Trouble; edge: number; outage: Setting; night: Setting }
export function outcomeOf(cr: number, job: Job): Outcome {
  const at = (world: Condition): Setting => ({ ...world, cr, f: steer({ cr }, world, job) })
  const outage = at(outageOf(job))
  const night = at(NIGHT)
  const edge = edgeOf(outage)
  const trouble =
    outage.f < edge ? 'over'
    : voltsAt(outage) < LOW ? 'low'
    : outage.f < CLEAR * edge ? 'near'
    : voltsAt(night) > HIGH ? 'high'
    : undefined
  return { trouble, edge, outage, night }
}

/** Says that `f` is below `edge`, in as many digits as it takes for the two to read differently. */
export function tooLow(f: number, edge: number): string {
  const [whole, tenths] = [0, 1].map((digits) => [edge, f].map((v) => (v / 1e3).toFixed(digits)))
  const pair = [whole, tenths].find(([a, b]) => a !== b)
  return pair ? `低于 ${pair[0]} kHz 就危险，芯片却降到了 ${pair[1]} kHz` : `低于 ${tenths[0]} kHz 就危险，芯片还是低了一点点`
}

/** The danger line in kHz, for a card under a slider that shows `f` in whole numbers. */
export const lineAbove = (f: number, edge: number) => {
  const whole = (edge / 1e3).toFixed(0)
  return whole === (f / 1e3).toFixed(0) ? (edge / 1e3).toFixed(1) : whole
}
