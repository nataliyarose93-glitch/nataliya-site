/**
 * Physics of the level 4 game: the converter of level 1 at 12 V in and 5 V, 1 A out, watched for a few
 * microseconds. No React here. `npm test` compares it with ngspice, see `sim/mosfet-pwm`.
 *
 * SI units.
 */
import { LAMP_OHMS, outputVolts, rippleAmps, switchingLoss } from '../how-smps-works/physics.ts'

export const SUPPLY = 12
export const DUTY = 5 / 12
export const AMPS = outputVolts(SUPPLY, DUTY) / LAMP_OHMS

export const SLOWEST = 150e3
export const FASTEST = 1e6
/** What the screen shows. The first turn-on comes a moment in, so its edge and the climb after it are both in view. */
export const SPAN = 20e-6
const FIRST_ON = 1e-6

/** Limits of every design in the level. */
export const RIPPLE = 0.5
export const HOT = 65
/** A small converter chip with little copper around it, °C per watt. */
const CHIP_THERMAL = 200

/** A coil, and the air in the box around the chip in °C. */
export type Site = { henries: number; room: number }

export const FIRST: Site = { henries: 12e-6, room: 40 }
export const SMALLER: Site = { henries: 9e-6, room: 40 }
/** The design that round 3 starts from. */
export const KNOWN = { ...FIRST, f: 550e3 }
/** Round 3: one step may be slower, the next must be faster. A retry gets the other numbers. */
export const NEW_SITES: Site[][] = [
  [{ henries: 24e-6, room: 51 }, { henries: 18e-6, room: 48 }],
  [{ henries: 8e-6, room: 36 }, { henries: 10e-6, room: 38 }],
]

export const ripple = (f: number, henries: number) => rippleAmps(SUPPLY, DUTY, f, henries)
export const celsius = (f: number, { henries, room }: Site) =>
  room + CHIP_THERMAL * switchingLoss(SUPPLY, DUTY, f, henries)
export const onTime = (f: number) => DUTY / f

export type Trouble = 'ripple' | 'hot'
export function troubleOf(f: number, site: Site): Trouble | undefined {
  if (ripple(f, site.henries) > RIPPLE) return 'ripple'
  if (celsius(f, site) > HOT) return 'hot'
}

/** Position in the cycle, from 0 at turn-on to 1. */
const phaseAt = (t: number, f: number) => {
  const p = (t - FIRST_ON) * f
  return p - Math.floor(p)
}
export const isOn = (t: number, f: number) => phaseAt(t, f) < DUTY

export function coilAmpsAt(t: number, f: number, henries: number) {
  const p = phaseAt(t, f)
  return AMPS + ripple(f, henries) * (p < DUTY ? p / DUTY - 0.5 : 0.5 - (p - DUTY) / (1 - DUTY))
}

export type Stretch = { from: number; to: number; on: boolean }
/** The screen cut into stretches with the upper switch on or off. */
export function stretches(f: number): Stretch[] {
  const out: Stretch[] = []
  for (let k = Math.floor(-FIRST_ON * f); FIRST_ON + k / f < SPAN; k++) {
    const start = FIRST_ON + k / f
    for (const [from, to, on] of [[start, start + DUTY / f, true], [start + DUTY / f, start + 1 / f, false]] as const)
      if (to > 0 && from < SPAN) out.push({ from: Math.max(0, from), to: Math.min(SPAN, to), on })
  }
  return out
}

/** Width of the spike a change-over leaves on the screen. The same for each, so that more of them are visibly more heat. */
export const HEAT_WIDTH = 0.32e-6

/** Moments at which the switches change over. Each costs a little heat. */
export const edges = (f: number) => stretches(f).slice(1).map((s) => s.from)

