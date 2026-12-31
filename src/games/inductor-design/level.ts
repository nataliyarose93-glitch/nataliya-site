/**
 * What level 17 shows and asks: the coil current over half a mains cycle and over three switching cycles,
 * and the jobs and limits of its rounds. No React here. `sim/inductor-design` checks it.
 */
import { currentFor, packing, type Core } from '../magnetics/physics.ts'
import type { Currents } from '../pfc/physics.ts'
import { AIR, BUS, FREQUENCY, look, LOW, settled, TALL, WATTS, type Instant, type Look, type Part } from './physics.ts'

/** What the player chooses. Gap and wire in mm. */
export type Choice = { turns: number; gap: number; wire: number }
/** What the coil has to do, and what the switch survives. */
export type Job = {
  core: Core
  /** Mains voltage, V rms. */
  vac: number
  watts: number
  /** Highest current of the switch, A. */
  limit: number
  /** Air inside the case once everything is warm, °C. */
  air: number
}

export const partOf = ({ core }: Job, { turns, gap, wire }: Choice): Part => ({ core, turns, gap: gap / 1e3, wire: wire / 1e3 })
export const packed = ({ core }: Job, { turns, wire }: Choice) => packing(core, turns, wire / 1e3)
export const settledAt = (job: Job, choice: Choice) => settled(partOf(job, choice), job.vac, job.watts, job.air)
export const lookAt = (job: Job, choice: Choice, celsius: number) => look(partOf(job, choice), job.vac, celsius, job.watts)

/* —— Three switching cycles —— */

export const PERIOD = 1 / FREQUENCY
export const ZOOM = 3
export const SPAN = ZOOM * PERIOD

/** `empty` once the coil has nothing left and its current is zero. */
export type Phase = 'on' | 'off' | 'empty'
export type Moment = {
  phase: Phase
  amps: number
  /** T */
  flux: number
}

/** The coil at a moment of the three cycles. The flux moves in straight lines, and the current follows from it. */
export function momentAt({ core, turns, gap }: Part, { on, fall, from, to }: Instant, celsius: number, t: number): Moment {
  const at = (((t / PERIOD) % 1) + 1) % 1
  const flux = at < on ? from + ((to - from) * at) / on : to - ((to - from) * (at - on)) / fall
  if (at >= on && flux < from) return { phase: 'empty', amps: 0, flux: 0 }
  return { phase: at < on ? 'on' : 'off', amps: Math.max(0, currentFor(core, turns, gap, flux, celsius)), flux }
}

/** The bus is taken as steady: its capacitor covers whatever the diode does not bring. */
export function currentsOf({ phase, amps }: Pick<Moment, 'phase' | 'amps'>, watts: number): Currents {
  const out = phase === 'off' ? amps : 0
  const load = watts / BUS
  return { in: amps, low: phase === 'on' ? amps : 0, out, capacitor: out - load, load }
}

/** Current at the highest point of the mains, without the ripple. */
export const meanOf = ({ worst }: Look) => worst.mean
export const rippleOf = ({ worst }: Look) => worst.high - worst.low

/* —— Limits of this example —— */

/** Fullest hot core that still counts. The rest is margin for start-up, overload and a hotter day. */
export const SAFE_FILL = 0.85
/** Highest average temperature, °C: the limit for the lowest insulation class, 105. The hottest spot is above it. */
export const HOT = 100
/** The coil before it is switched on, °C. */
export const MORNING = 25

/** Shown in whole degrees, so 100.4 still reads as 100. */
export const tooHot = (celsius: number) => celsius > HOT + 0.5

export type Trouble = 'unfit' | 'ripple' | 'full' | 'warm' | 'hot' | 'edge'
/** Saturation is to blame only if the same coil without it would have stayed below the limit. */
export function troubleOf(job: Job, choice: Choice): Trouble | undefined {
  if (!packed(job, choice).fits) return 'unfit'
  const cold = lookAt(job, choice, MORNING)
  if (cold.peak > job.limit) return cold.straight > job.limit ? 'ripple' : 'full'
  const end = settledAt(job, choice)
  if (lookAt(job, choice, Math.min(end, HOT)).peak > job.limit) return 'warm'
  if (tooHot(end)) return 'hot'
  if (lookAt(job, choice, end).fill > SAFE_FILL) return 'edge'
}

/* —— The rounds —— */

export const TURNS = { min: 10, max: 40 }
export const GAP = { min: 0, max: 4, step: 0.1 }
export const WIRE = { min: 1, max: 3, step: 0.1 }

/** Mains voltage: normal, and as low as it may get. */
export const NORMAL = 220
export const SAG = 176

export const USUAL: Job = { core: TALL, vac: NORMAL, watts: WATTS, limit: 20, air: AIR }
export const SAGGED: Job = { ...USUAL, vac: SAG }

/** The design that the last round starts from. It passes at 176 V, and the page works it out. */
export const KNOWN: Choice = { turns: 27, gap: 2.8, wire: 2 }
/** Too hot. The guess is what a thicker wire does first. */
export const THIN: Choice = { ...KNOWN, wire: 1.2 }
/** The guess is what half as many turns do to the ripple. */
export const MANY: Choice = { turns: 36, gap: KNOWN.gap, wire: 1.6 }

export type Twist = 'low' | 'strong'
/** Another try gets the other one, so what carries over is the reasoning and not the slider positions. */
export const TWISTS: { id: Twist; job: Job }[] = [
  { id: 'low', job: { ...SAGGED, core: LOW, air: 55 } },
  { id: 'strong', job: { ...SAGGED, watts: 1800, limit: 25 } },
]
