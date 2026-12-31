/** What the player has to reach in level 13, and what goes wrong first. Limits are those of this example. */
import { curveOf, cycleOf, shorts, tankOf, type Parts, type Setting } from '../llc/cycle.ts'
import { halfWave, readCurve, resonance, SOFT_VOLTS, steadyState, TANK, TURNS, type Condition } from '../llc/physics.ts'
import { CLEAR, edgeOf, HIGH, LOW, steer, voltsAt } from '../llc/tasks.ts'

/** Turns on the left for one on the right, and the magnetising inductance. */
export type Design = { ratio: number; lm: number }
export const RATIOS: [number, number] = [6, 12]
export const HENRYS: [number, number] = [50e-6, 400e-6]
export const partsOf = ({ ratio, lm }: Design): Parts => ({ cr: TANK.cr, lm, ratio })

/** The range of the control chip. It stays the same on this level. */
export const CHIP = { fMin: 50e3, fMax: 150e3 }
/** Where the resonant coil and capacitor cancel each other. No part of this level moves it. */
export const NATURAL = resonance(TANK)

/** A machine: the bus on a normal day and in an outage, and the most that may circulate by day. */
export type Job = { day: number; outage: number; idle?: number }
export type Leg = 'outage' | 'day' | 'night'
export const NAMES: Record<Leg, string> = { outage: '停电', day: '平时', night: '深夜' }
/** At night the bus is a little higher and there is almost nothing to feed. */
export const worldOf = ({ day, outage }: Job, leg: Leg): Condition =>
  leg === 'outage' ? { vbus: outage, load: 1 } : leg === 'day' ? { vbus: day, load: 1 } : { vbus: Math.round(day * 1.05), load: 0.1 }

/* —— Round 1: turns —— */

/** No chip yet: the bridge runs close to its natural frequency, where the tank neither adds nor takes away. */
export const PLAIN = { vbus: 400, load: 1, f: 103e3, lm: TANK.lm }
export const FIRST_RATIO = 11
export const plain = (ratio: number): Setting => ({ vbus: PLAIN.vbus, load: PLAIN.load, f: PLAIN.f, ...partsOf({ ratio, lm: PLAIN.lm }) })
/** Per try. The number of turns that suits 400 V does not suit these. */
export const TURN_JOBS: Job[] = [{ day: 340, outage: 252 }, { day: 345, outage: 255 }]

/* —— Round 2: magnetising inductance, at 8:1 —— */

export const FIRST_LM = 300e-6
export const COIL_JOBS: Job[][] = [
  [{ day: 400, outage: 268, idle: 9 }, { day: 400, outage: 268, idle: 9 }],
  [{ day: 400, outage: 330, idle: 5 }, { day: 400, outage: 325, idle: 5 }],
]
export const COIL_RATIO = TURNS

/* —— Round 3: both —— */

export const BOTH_JOBS: Job[][] = [
  [{ day: 380, outage: 255, idle: 9 }, { day: 370, outage: 252, idle: 9 }],
  [{ day: 320, outage: 270, idle: 5 }, { day: 325, outage: 275, idle: 5 }],
]

/* —— What happens —— */

/** The largest current that only runs through the magnetising coil and back. */
export function idleAmps(s: Setting) {
  const tank = tankOf(s.cr, s.lm)
  const load = s.load * (TURNS / (s.ratio ?? TURNS)) ** 2
  const steady = steadyState(tank, s.f, load, readCurve(curveOf(s), s.f))
  return Math.max(...halfWave(tank, s.f, steady).map((m) => Math.abs(m.im))) * s.vbus
}

/** The highest output on the right of where the switches start to fail, in volts. */
export function summitOf(s: Setting) {
  const curve = curveOf(s)
  return (Math.max(...curve.at.map((a) => a.gain)) * s.vbus) / (s.ratio ?? TURNS)
}

/** `over`: the switches fail in the outage. `near`: they do not, but almost. `weak`: they fail at night, for want of current. */
export type Trouble = 'over' | 'low' | 'near' | 'hot' | 'high' | 'weak'
export const LEG_OF: Record<Trouble, Leg> = { over: 'outage', low: 'outage', near: 'outage', hot: 'day', high: 'night', weak: 'night' }
export type Outcome = { trouble?: Trouble; edge: number } & Record<Leg, Setting>

export function outcomeOf(design: Design, job: Job): Outcome {
  const parts = partsOf(design)
  const at = (leg: Leg): Setting => {
    const world = worldOf(job, leg)
    return { ...world, ...parts, f: steer(parts, world, CHIP) }
  }
  const [outage, day, night] = [at('outage'), at('day'), at('night')]
  const edge = edgeOf(outage)
  const trouble =
    // Far beyond the summit there are odd places where the voltage does reach zero. There only the output is wrong.
    outage.f < edge && cycleOf(outage).left > SOFT_VOLTS ? 'over'
    : voltsAt(outage) < LOW ? 'low'
    : outage.f < CLEAR * edge ? 'near'
    : job.idle !== undefined && idleAmps(day) > job.idle ? 'hot'
    : voltsAt(night) > HIGH ? 'high'
    : [night, day].some((s) => cycleOf(s).left > SOFT_VOLTS) ? 'weak'
    : undefined
  return { trouble, edge, outage, day, night }
}

export const crossed = (s: Setting) => shorts(cycleOf(s), s.vbus)
