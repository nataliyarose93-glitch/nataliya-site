import { COOL_WAKE, GATE_LIMIT, HOT_WAKE, RATED, run, type Setting, type Switching } from './physics.ts'

/** What each step asks for, and how a result is judged. No React. */

export type Reading = 'peak' | 'heat' | 'gap' | 'quiet' | 'depth'
export type Control = 'ohms' | 'dead' | 'below'
/** As the sliders show it: ohm, ns and volts below zero. */
export type Design = Record<Control, number>
export type Task = {
  start: Design
  controls: Control[]
  kHz: number
  wake: number
  /** Most heat, in W. */
  heat: number
  /** Highest voltage on a switch, in V. */
  peak: number
  /** The gate margins count once the player can change them. */
  gate?: boolean
  meters: Reading[]
}
/** The second row is sent back without losing the round: nothing broke, but there is no margin. */
export type Loss = 'short' | 'woken' | 'pierced' | 'spike' | 'slow' | 'idle'
export type Slim = 'gap' | 'restless' | 'deep' | 'high'
export type Verdict = { loss?: Loss; slim?: Slim; at: number }

/** 80 % of the rating, as in level 7. */
export const PEAK = 0.8 * RATED
/** Time that both must be shut, in ns, and the distance of the gate from its two lines, in V. Game values. */
export const GAP = 30
export const QUIET = 1
export const DEPTH = 1

export const settingOf = (d: Design, task: Task): Setting => ({ ohms: d.ohms, dead: d.dead * 1e-9, below: d.below, wake: task.wake })
export const measure = (d: Design, task: Task) => {
  const result = run(settingOf(d, task))
  return { result, watts: result.joules * task.kHz * 1e3 }
}

export function judge(r: Switching, watts: number, task: Task, dead: number): Verdict {
  const { when, end } = r
  if (r.dip < GATE_LIMIT[0]) return { loss: 'pierced', at: when.dip }
  if (r.apart <= 0) return { loss: 'short', at: when.both }
  if (r.bump >= task.wake) return { loss: 'woken', at: when.bump }
  if (r.peak >= RATED) return { loss: 'spike', at: when.peak }
  // A long dead time heats the body diode, a large resistor the switching itself.
  if (watts > task.heat) return { loss: dead > 200 ? 'idle' : 'slow', at: end }
  if (r.apart * 1e9 < GAP) return { slim: 'gap', at: end }
  if (r.peak > task.peak) return { slim: 'high', at: end }
  if (task.gate && r.bump > task.wake - QUIET) return { slim: 'restless', at: end }
  if (task.gate && r.dip < GATE_LIMIT[0] + DEPTH) return { slim: 'deep', at: end }
  return { at: end }
}

export const SPEED: Task[] = [
  { start: { ohms: 3, dead: 200, below: 0 }, controls: ['ohms'], kHz: 100, wake: COOL_WAKE, heat: 20, peak: PEAK, meters: ['peak', 'heat'] },
  { start: { ohms: 17, dead: 200, below: 0 }, controls: ['ohms'], kHz: 200, wake: COOL_WAKE, heat: 32, peak: PEAK, meters: ['peak', 'heat'] },
]
export const APART: Task[] = [
  { start: { ohms: 12, dead: 30, below: 0 }, controls: ['dead'], kHz: 100, wake: COOL_WAKE, heat: 16, peak: PEAK, meters: ['gap', 'heat'] },
  { start: { ohms: 12, dead: 90, below: 0 }, controls: ['ohms', 'dead'], kHz: 100, wake: COOL_WAKE, heat: 22, peak: 440, meters: ['peak', 'gap', 'heat'] },
]
export const BELOW: Task[] = [
  { start: { ohms: 12, dead: 120, below: 0 }, controls: ['below'], kHz: 100, wake: HOT_WAKE, heat: 20, peak: PEAK, gate: true, meters: ['quiet', 'depth'] },
  { start: { ohms: 18, dead: 60, below: 1 }, controls: ['ohms', 'dead', 'below'], kHz: 200, wake: HOT_WAKE, heat: 24, peak: PEAK, gate: true, meters: ['peak', 'gap', 'heat'] },
]
export const RANGE: Record<Control, { min: number; max: number; step: number }> = {
  ohms: { min: 3, max: 30, step: 1 },
  dead: { min: 20, max: 300, step: 10 },
  below: { min: 0, max: 10, step: 0.5 },
}
