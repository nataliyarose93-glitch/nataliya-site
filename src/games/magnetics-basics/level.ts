/**
 * What level 16 shows and asks: three switching periods of the winch supply in `physics.ts`, the core's
 * curve, and the loads and limits of its rounds. No React here. `sim/magnetics-basics` checks it.
 */
import { currentFor, fluxSwing, fullAt } from '../magnetics/physics.ts'
import { BATTERY, CORE, MOTOR, PERIOD, pull } from './physics.ts'

export type Cargo = 'melon' | 'piano' | 'car' | 'fridge'
export const CARGO_NAMES: Record<Cargo, string> = { melon: '西瓜', piano: '钢琴', car: '小汽车', fridge: '冰箱' }

/** A coil and the current that the motor needs to hold its load. */
export type Rig = {
  turns: number
  /** mm */
  gap: number
  amps: number
}

/* —— The screen —— */

export const DUTY = MOTOR / BATTERY
export const SPAN = 3 * PERIOD
/** The first turn-on comes a moment in, so its edge is in view. */
const FIRST_ON = 1e-6

export type Stretch = { from: number; to: number; on: boolean }
export const STRETCHES: Stretch[] = Array.from({ length: 4 }, (_, i) => FIRST_ON + (i - 1) * PERIOD)
  .flatMap((start) => [
    { from: start, to: start + DUTY * PERIOD, on: true },
    { from: start + DUTY * PERIOD, to: start + PERIOD, on: false },
  ])
  .filter((s) => s.to > 0 && s.from < SPAN)
  .map((s) => ({ ...s, from: Math.max(0, s.from), to: Math.min(SPAN, s.to) }))

/** 0 at the bottom of the current and 1 at its top. The flux moves in a straight line between them. */
function height(t: number) {
  const phase = (((t - FIRST_ON) / PERIOD) % 1 + 1) % 1
  return phase < DUTY ? phase / DUTY : (1 - phase) / (1 - DUTY)
}

export type View = {
  peak: number
  /** How full the core gets: 1 where its inductance has fallen to half. */
  fill: number
  /** How full it is at its lowest. Below 0 the current has turned round. */
  least: number
  at: (t: number) => { amps: number; fill: number }
}

/** Current and core of one rig over the screen. */
export function view({ turns, gap, amps }: Rig): View {
  const metres = gap / 1e3
  const { peak, flux, fill } = pull({ turns, gap: metres }, amps)
  const swing = fluxSwing(CORE, turns, MOTOR, (1 - DUTY) * PERIOD)
  const full = fullAt(CORE, metres)
  return {
    peak,
    fill,
    least: (flux - swing) / full,
    at: (t) => {
      const b = flux - swing * (1 - height(t))
      return { amps: currentFor(CORE, turns, metres, b), fill: b / full }
    },
  }
}

/** The curve of a core: the current that a coil takes to fill it so far. */
export function curve({ turns, gap }: Pick<Rig, 'turns' | 'gap'>, from: number, to: number, steps = 80): [fill: number, amps: number][] {
  const metres = gap / 1e3
  const full = fullAt(CORE, metres)
  return Array.from({ length: steps + 1 }, (_, i) => {
    const fill = from + ((to - from) * i) / steps
    return [fill, currentFor(CORE, turns, metres, fill * full)]
  })
}

/** With the digits that matter next to the limit. */
export const showAmps = (a: number, limit: number) => `${a.toFixed(limit < 1 ? 2 : 1)} A`

/* —— Limits —— */

/** Fullest core that still counts. The rest is margin for a heavier load or a hotter core. */
export const SAFE_FILL = 0.85

export type Trouble = 'ripple' | 'full' | 'margin'
/** Saturation is to blame only if the same coil without it would have stayed below the limit. */
export function troubleOf({ turns, gap, amps }: Rig, limit: number): Trouble | undefined {
  const p = pull({ turns, gap: gap / 1e3 }, amps)
  if (p.peak > limit) return p.straight > limit ? 'ripple' : 'full'
  if (p.fill > SAFE_FILL) return 'margin'
}

/* —— The rounds —— */

export const TURNS = { min: 5, max: 40 }
export const GAP = { min: 0, max: 1, step: 0.05 }

export type Job = { cargo: Cargo; amps: number; limit: number }
export const MELON: Job = { cargo: 'melon', amps: 0.3, limit: 0.6 }
/** Full enough for a spike. The guess is what twice as many turns do to it. */
export const SPIKY_TURNS = 16
export const PIANO: Job = { cargo: 'piano', amps: 4, limit: 6 }
export const PIANO_TURNS = 12

/** The setting the last round starts from. It lifts the piano. */
export const KNOWN: Rig = { turns: PIANO_TURNS, gap: 0.35, amps: PIANO.amps }
/** Another try gets the other one, so what carries over is the reasoning and not the slider position. */
export const NEW_JOBS: (Job & { turns: number })[] = [
  { cargo: 'car', amps: 5, turns: 18, limit: 6 },
  { cargo: 'fridge', amps: 3.2, turns: 8, limit: 6 },
]
