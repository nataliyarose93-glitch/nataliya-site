/**
 * Physics of the level 2 game: a toy tram whose small computer runs from a capacitor.
 * No React here. `npm test` compares it with the ngspice runs in `sim/capacitor/reference.json`.
 *
 * SI units.
 */
export type Feed = { volts: number; ohms: number }

/** Below this the computer restarts, above that it burns. */
export const REBOOT = 3
export const BURN = 5.8

/**
 * Capacitor voltage after `dt`. The computer draws a constant current. The rail charges the
 * capacitor through a resistance and cannot take charge back; `feed` is undefined over a dead rail.
 */
export function step(volts: number, farads: number, amps: number, feed: Feed | undefined, dt: number): number {
  if (!feed || volts >= feed.volts) return Math.max(0, volts - (amps * dt) / farads)
  const settled = feed.volts - amps * feed.ohms
  const next = settled + (volts - settled) * Math.exp(-dt / (feed.ohms * farads))
  return Math.max(0, Math.min(feed.volts, next))
}

/* —— Round 1: one stretch without power —— */

export const RAIL: Feed = { volts: 5, ohms: 1 }
export const COMPUTER = 0.05
/** The whole track, in seconds of real time. */
export const TRACK = 0.24

export type Gap = { from: number; to: number }

/** Voltage along the track, one sample every 0.5 ms. */
export function ride(farads: number, gap: Gap, every = 0.5e-3): [number, number][] {
  let volts = RAIL.volts - COMPUTER * RAIL.ohms
  const out: [number, number][] = []
  const count = Math.round(TRACK / every)
  for (let i = 0; i <= count; i++) {
    const t = i * every
    out.push([t, volts])
    volts = step(volts, farads, COMPUTER, t >= gap.from - 1e-9 && t < gap.to - 1e-9 ? undefined : RAIL, every)
  }
  return out
}

/** The capacitor that is just big enough to get through. */
export const neededFarads = (gap: Gap) =>
  (COMPUTER * (gap.to - gap.from)) / (RAIL.volts - COMPUTER * RAIL.ohms - REBOOT)

/* —— Round 2: power in stripes —— */

export const STRIPES: Feed = { volts: 9, ohms: 36 }
export const STRIPE = 0.02

/** Height of the can. Capacitors of one type and voltage hold about the same charge per volume. */
export const canSize = (farads: number) => Math.cbrt(farads * 1e6)
