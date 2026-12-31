import { COOL_WAKE, GATE_BREAKS, HOT_WAKE, LOOP, RATED, run, type Setting, type Switching } from './physics.ts'

/** What each step asks for, and how a result is judged. No React. */

export type Job = { setting: Setting; khz: number }
/** One change-over each way, and the heat of the leg at this frequency, in W. */
export type Result = { film: Switching; watts: number; khz: number }
export const resultOf = ({ setting, khz }: Job): Result => {
  const film = run(setting)
  return { film, watts: film.joules * khz * 1e3, khz }
}

export const KNOWN: Job = { setting: { ohms: 12, dead: 120e-9, below: 0, wake: COOL_WAKE, bus: 400, loop: LOOP }, khz: 120 }
export const at = (change: Partial<Setting>, job = KNOWN): Job => ({ ...job, setting: { ...job.setting, ...change } })

/* Limits of this example. */
/** 80 % of the rating, spike included, as in level 14. */
export const PEAK = 0.8 * RATED
/** Heat of both switches together that the heat sink takes away, in W. */
export const HEAT = 20
/**
 * Time that both are shut, in ns, when the lower switch takes over. Below about 45 ns the upper gate has not
 * emptied and is lifted over the threshold. The other way round the gap is about 15 ns shorter.
 */
export const GAP: [number, number] = [60, 100]
/** The lifted gate stays this far below the threshold, in V. */
export const QUIET = 1
/** The lowest gate voltage, undershoot included, in V. */
export const LOWEST = -6

/** `gap` and `gate` are looked at once the player sets them. */
export type Watched = 'speed' | 'gap' | 'gate'
/** The first three break the leg at that moment. */
export type Trouble = 'pierced' | 'lifted' | 'both' | 'spike' | 'hot' | 'narrow' | 'wide' | 'restless' | 'deep'

/** What the player reads has one decimal, and that is what counts. */
const shown = (v: number) => Math.round(v * 10) / 10
export const gapOf = ({ film }: Result) => Math.round((film.waits[0][1] - film.waits[0][0]) * 1e9)

export function troubleOf(result: Result, watched: Watched): Trouble | undefined {
  const { film, watts } = result
  if (film.dip < GATE_BREAKS) return 'pierced'
  if (film.apart <= 0) return 'both'
  if (film.bump >= film.setting.wake) return 'lifted'
  if (Math.round(film.peak) > PEAK) return 'spike'
  if (shown(watts) > HEAT) return 'hot'
  if (watched === 'gap' && gapOf(result) < GAP[0]) return 'narrow'
  if (watched === 'gap' && gapOf(result) > GAP[1]) return 'wide'
  if (watched === 'gate' && shown(film.bump) > shown(film.setting.wake - QUIET)) return 'restless'
  if (watched === 'gate' && shown(film.dip) < LOWEST) return 'deep'
}

/** When the leg breaks, in s from the start. */
export function breaksAt({ film }: Result, trouble?: Trouble) {
  if (trouble === 'pierced') return film.samples.find((s) => s.t > film.at[1] && s.gate.upper < GATE_BREAKS - 0.01)?.t
  // The first sample past the threshold, so that the drawing shows the switch conducting.
  if (trouble === 'lifted') return film.samples.find((s) => s.t >= film.when.lifted && s.gate.upper > film.setting.wake)?.t ?? film.when.lifted
  if (trouble === 'both') return film.when.both
}

export const RANGE = { ohms: [4, 20], dead: [20, 200], below: [0, 8] } as const
/** The hot chip, then a higher frequency with half the wiring. The second of each is for another try. */
export const NEW_JOBS: Job[][] = [
  [at({ wake: HOT_WAKE }), at({ wake: 2.5 })],
  [
    { setting: { ...KNOWN.setting, wake: HOT_WAKE, loop: 10e-9 }, khz: 200 },
    { setting: { ...KNOWN.setting, wake: HOT_WAKE, loop: 12e-9 }, khz: 180 },
  ],
]
