/**
 * What level 1 shows and asks: a few switching periods of the converter in `physics.ts`, and the lamps and
 * batteries of its rounds. No React here. `npm test` compares it with ngspice, see `sim/how-smps-works`.
 */
import { LAMP_OHMS, linearLoss, outputVolts, switchingLoss } from './physics.ts'

export const F = 200e3
/** What the screen shows: four periods. The first turn-on comes a moment in, so its edge is in view. */
export const SPAN = 4 / F
const FIRST_ON = 1e-6

export type Stretch = { from: number; to: number; on: boolean }
/** The screen cut into stretches with the switch on or off. */
export function stretches(duty: number): Stretch[] {
  if (duty <= 0 || duty >= 1) return [{ from: 0, to: SPAN, on: duty >= 1 }]
  const out: Stretch[] = []
  for (let k = -1; k < 4; k++) {
    const start = FIRST_ON + k / F
    for (const [from, to, on] of [[start, start + duty / F, true], [start + duty / F, start + 1 / F, false]] as const)
      if (to > 0 && from < SPAN) out.push({ from: Math.max(0, from), to: Math.min(SPAN, to), on })
  }
  return out
}

/** The moments when the switch changes over. */
export const edges = (duty: number) =>
  stretches(duty).flatMap((s) => (s.from > 0 ? [s.from] : []))
/** How long the heat of one change-over is drawn. Its height is battery voltage times lamp current. */
export const SPIKE = 7e-9

/* —— The lamps and batteries —— */

export const SUPPLY = 12
/** Half on, half off, with a lamp for exactly that. */
export const HALF = { rated: 6, duty: 50 }
export const NEXT_LAMP = 9
/** Set without power. A retry gets the other lamp. */
export const BLIND_LAMPS = [3, 4]
/** The lamp of rounds 2 and 3. */
export const RATED = 5
/** The last battery, or the other one after a miss. */
export const NEW_BATTERIES = [18, 15]

/** This far from its rated voltage a lamp counts as lit. */
export const CLOSE = 0.5
/** Above this share of its rated voltage a lamp burns out. */
export const POP_AT = 1.3

export type Trouble = 'pop' | 'bright' | 'dim'
export function troubleOf(volts: number, rated: number): Trouble | undefined {
  if (volts > rated * POP_AT) return 'pop'
  if (volts > rated + CLOSE) return 'bright'
  if (volts < rated - CLOSE) return 'dim'
}

/* —— Heat —— */

/** Both supplies have the same heat sink, °C per watt. */
const SINK = 8
export const ROOM = 25
export const oldWatts = (vin: number) => linearLoss(vin, RATED)
export const newWatts = (vin: number, duty: number) => (duty > 0 ? switchingLoss(vin, duty, F) : 0)
export const celsius = (watts: number) => ROOM + SINK * watts

export const lampAmps = (volts: number) => volts / LAMP_OHMS
export { outputVolts }

/* —— Round 2: the battery drifts —— */

/** Battery voltage over time in seconds, over and over. It starts and ends at 12 V. */
const DRIFT: [number, number][] = [[0, 12], [0.8, 12], [3.2, 9], [4.6, 9], [8.4, 17], [10, 17], [13.5, 9], [14.8, 9], [16.5, 12]]
export const STEADY_FOR = 11
export function batteryAt(t: number) {
  const time = t % DRIFT[DRIFT.length - 1][0]
  const i = DRIFT.findIndex(([at]) => at > time)
  const [t0, v0] = DRIFT[i - 1]
  const [t1, v1] = DRIFT[i]
  return v0 + ((v1 - v0) * (time - t0)) / (t1 - t0)
}
/** 1 while it rises, −1 while it falls. */
export const batteryTrend = (t: number) => Math.sign(batteryAt(t + 0.05) - batteryAt(t))
