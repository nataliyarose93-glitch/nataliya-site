/** What the player has to reach in level 10, and what goes wrong first. Limits are those of this example. */
import { cycleOf, needed, release, SERIES, shorts, steer, STEP, type Cycle } from './physics.ts'

export const WANT = 48
export const LOW = 46
export const HIGH = 50
/** Below this a switch closes without harm. */
export const SOFT_VOLTS = 8

/* —— Round 1: the player moves the right leg —— */

export const DEGREES: [number, number] = [60, 170]
export const FIRST = { vbus: 400, load: 1, dead: 200e-9, series: SERIES }
export const FROM = 90
export const turned = (degrees: number) => cycleOf({ ...FIRST, shift: degrees / 180 })

/* —— Round 2: a chip holds the output, the player sets the dead time —— */

export const GAPS: [number, number] = [40, 400]
/** Spare time on both sides of the rest at zero, in ns. */
export const SPARE = 20
/** As far as the chip can move the right leg, and as far as it may in normal use. */
export const MOST = 172
export const LIMIT = 165

export type Night = { load: number; series: number }
export const NIGHTS: Night[] = [{ load: 0.4, series: SERIES }, { load: 0.7, series: 5e-6 }]
export const held = (nanos: number, { load, series }: Night) =>
  steer({ vbus: 400, load, series, dead: nanos * 1e-9 }, WANT, MOST / 180)

/** Between which times, in ns, the switch voltage of a leg rests at zero. */
export function restOf(leg: 'left' | 'right', cycle: Cycle, until = 440e-9) {
  const wave = release(leg, cycle, until)
  const from = wave.findIndex((v) => v < SOFT_VOLTS)
  const after = from < 0 ? -1 : wave.findIndex((v, i) => i > from && v >= SOFT_VOLTS)
  const nano = (i: number) => i * STEP * 1e9
  const lowest = wave.indexOf(Math.min(...wave))
  return { wave, rest: from < 0 ? undefined : { from: nano(from), to: nano(after < 0 ? wave.length : after) }, lowest: nano(lowest) }
}

/** `through`: so late that the leg connects bus to bus. The others only waste heat, or come close to it. */
export type Miss = 'short' | 'long' | 'through' | 'edge-short' | 'edge-long'
/** The left leg decides: at these loads the right one is down before it. */
export function missOf(nanos: number, night: Night): Miss | undefined {
  const cycle = held(nanos, night)
  if (shorts(cycle)) return 'through'
  const { rest } = restOf('left', cycle)
  if (!rest || nanos < rest.from) return 'short'
  if (nanos > rest.to) return 'long'
  return nanos < rest.from + SPARE ? 'edge-short' : nanos > rest.to - SPARE ? 'edge-long' : undefined
}

/* —— Round 3: the chip sets shift and dead time, the player picks the coil —— */

export const HENRIES: [number, number] = [3e-6, 40e-6]
/** The left leg has to have this much more current than it needs. */
export const PLENTY = 1.1

/** The least power it has to serve, and the bus just before the mains is back. */
export type Job = { night: number; outage: number }
export const FIRST_JOB: Job = { night: 0.4, outage: 345 }
/**
 * Per step, and another set for another try. The one that passed the step before never passes: the first job needs
 * a middling coil, then a large one, then a small one.
 */
export const NEW_JOBS: Job[][] = [
  [{ night: 0.32, outage: 380 }, { night: 0.33, outage: 375 }],
  [{ night: 0.6, outage: 310 }, { night: 0.65, outage: 305 }],
]

/** A chip that waits until the left leg is down, and a little longer, or closes at the lowest point it reaches. */
export function run(vbus: number, load: number, series: number): Cycle {
  const at = (dead: number) => steer({ vbus, load, series, dead }, WANT, MOST / 180)
  const first = at(120e-9)
  const left = restOf('left', first)
  const right = restOf('right', first)
  const wait = left.rest ? Math.min(left.rest.from + 30, (left.rest.from + left.rest.to) / 2) : left.lowest
  const nanos = Math.max(wait, right.rest ? right.rest.from + 10 : 0)
  return at((Math.round(nanos / 2) * 2) / 1e9)
}

export type Trouble = 'weak' | 'near' | 'low' | 'tight'
export type Outcome = { trouble?: Trouble; night: Cycle; outage: Cycle; plenty: number; degrees: number }
export function outcomeOf(series: number, job: Job): Outcome {
  const outage = run(job.outage, 1, series)
  const night = run(400, job.night, series)
  const plenty = night.leftAmps / needed(400, series)
  const degrees = outage.setting.shift * 180
  const trouble =
    outage.volts < LOW ? 'low'
    : night.leftOver >= SOFT_VOLTS ? 'weak'
    : plenty < PLENTY ? 'near'
    : degrees > LIMIT ? 'tight'
    : undefined
  return { trouble, night, outage, plenty, degrees }
}
