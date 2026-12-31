/** What the player has to reach in level 9, and what goes wrong first. Limits are those of this example. */
import { curveOf, cycleOf, tankOf, type Setting } from './cycle.ts'
import { neededGain, readCurve, regulate, SOFT_VOLTS, softEdge, TURNS, voltsAtTurnOn, VOUT, type Condition } from './physics.ts'

export const LOW = 46
export const HIGH = 50
/** The frequency has to stay this much above the one where the switches start to fail. */
export const CLEAR = 1.12

export const FARADS: [number, number] = [47e-9, 220e-9]
export const HERTZ: [number, number] = [44e3, 190e3]
export const NIGHT: Condition = { vbus: 420, load: 0.1 }
export const PLAIN: Setting = { vbus: 400, load: 1, f: 110e3, cr: 100e-9 }

/** Lowest frequency at which the switch voltage still reaches zero in time. */
export function edgeOf(s: Omit<Setting, 'f'>) {
  const curve = curveOf(s)
  const tank = tankOf(s.cr)
  let soft = softEdge(tank, curve, s.vbus)
  let hard = Math.max(curve.f[0], soft - (curve.f[1] - curve.f[0]))
  for (let n = 0; n < 8; n++) {
    const mid = (soft + hard) / 2
    if (voltsAtTurnOn(tank, readCurve(curve, mid), s.vbus) > SOFT_VOLTS) hard = mid
    else soft = mid
  }
  return soft
}
export const voltsAt = (s: Setting) => (readCurve(curveOf(s), s.f).gain * s.vbus) / TURNS

/* —— Round 2: the player is the controller —— */

/** The mains is out and the bus has fallen, then it is back, with little to do. Each starts from the frequency before. */
export const CALLS: { world: Condition; from: number }[] = [
  { world: { vbus: 300, load: 1 }, from: PLAIN.f },
  { world: NIGHT, from: 70e3 },
]
export type Slip = 'hard' | 'near' | 'low' | 'high'
/** The danger to the switches comes first: the right voltage on the wrong side of the summit is no win. */
export function slipOf(s: Setting): Slip | undefined {
  const edge = edgeOf(s)
  if (s.f < edge) return 'hard'
  const volts = voltsAt(s)
  if (volts < LOW) return 'low'
  if (volts > HIGH) return 'high'
  return s.f < CLEAR * edge ? 'near' : undefined
}

/* —— Round 3: a controller finds the frequency, the player picks the capacitor —— */

export type Job = { outage: number; fMin: number; fMax: number }
export const FIRST_JOB: Job = { outage: 340, fMin: 75e3, fMax: 150e3 }
/** What the player knows when the hints stop. */
export const KNOWN = { ...FIRST_JOB, cr: 100e-9 }
/** Per step, and another set for another try. */
export const NEW_JOBS: Job[][] = [
  [{ outage: 300, fMin: 75e3, fMax: 150e3 }, { outage: 290, fMin: 72e3, fMax: 150e3 }],
  [{ outage: 250, fMin: 50e3, fMax: 150e3 }, { outage: 255, fMin: 52e3, fMax: 150e3 }],
]
export const outageOf = (job: Job): Condition => ({ vbus: job.outage, load: 1 })

/** Where a controller ends that comes down from the highest frequency until the output is right. */
export function steer(cr: number, world: Condition, { fMin, fMax }: Job) {
  const curve = curveOf({ cr, load: world.load })
  const need = neededGain(world.vbus)
  if (readCurve(curve, fMax).gain > need) return fMax
  return Math.max(fMin, regulate(curve, need) ?? fMin)
}

export type Trouble = 'over' | 'low' | 'near' | 'high'
export type Outcome = { trouble?: Trouble; edge: number; outage: Setting; night: Setting }
export function outcomeOf(cr: number, job: Job): Outcome {
  const at = (world: Condition): Setting => ({ ...world, cr, f: steer(cr, world, job) })
  const outage = at(outageOf(job))
  const night = at(NIGHT)
  const edge = edgeOf(outage)
  const trouble =
    outage.f < edge ? 'over'
    : voltsAt(outage) < VOUT - 0.5 ? 'low'
    : outage.f < CLEAR * edge ? 'near'
    : voltsAt(night) > VOUT + 0.5 ? 'high'
    : undefined
  return { trouble, edge, outage, night }
}

/** Volts left on the lower left switch, and what the coil still carries, for a card. */
export const leftAt = (s: Setting) => cycleOf(s).left
