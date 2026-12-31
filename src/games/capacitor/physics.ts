/**
 * Physics of the level 2 game: a 6 V supply that keeps failing for a moment, a charging resistor, and a
 * capacitor in parallel with a small computer. No React here. `npm test` compares it with the ngspice runs in
 * `sim/capacitor/reference.json`.
 *
 * SI units.
 */
export const SUPPLY = 6
/** Limits the current that charges the capacitor. */
export const OHMS = 8
/** The supply stays on this long between two outages. */
export const ON = 0.1

/** Below this the computer restarts. */
export const REBOOT = 3
/** What the tasks ask for: some room above that, because a capacitor loses capacitance with age. */
export const ROOM = 3.3

/** What the computer draws, how long each outage lasts, and the largest capacitor that fits. */
export type Site = { amps: number; off: number; box: number }

/** The computer draws the same current at any voltage. That stops at 0 V, where the capacitor is empty. */
export function voltsAfter(volts: number, farads: number, amps: number, on: boolean, dt: number) {
  if (!on) return Math.max(0, volts - (amps * dt) / farads)
  const settled = SUPPLY - amps * OHMS
  return settled + (volts - settled) * Math.exp(-dt / (OHMS * farads))
}

/** Lowest and highest voltage once every outage is like the last. */
export function settled(farads: number, { amps, off }: Site) {
  const left = Math.exp(-ON / (OHMS * farads))
  const drop = (amps * off) / farads
  const low = Math.max(0, SUPPLY - amps * OHMS - drop / (1 - left))
  return { low, high: voltsAfter(low, farads, amps, true, ON) }
}

export type Stretch = { from: number; to: number; on: boolean; start: number }

/** The supply over `span`, from the moment it comes back. `start` is the voltage at the beginning of a stretch. */
export function stretches(farads: number, site: Site, span: number): Stretch[] {
  const { low, high } = settled(farads, site)
  const out: Stretch[] = []
  let from = 0
  for (let on = true; from < span - 1e-9; on = !on) {
    const to = Math.min(span, from + (on ? ON : site.off))
    out.push({ from, to, on, start: on ? low : high })
    from = to
  }
  return out
}

export const stretchAt = (t: number, all: Stretch[]) => all.findLast((s) => s.from <= t) ?? all[0]
export function voltsAt(t: number, farads: number, { amps }: Site, all: Stretch[]) {
  const s = stretchAt(t, all)
  return voltsAfter(s.start, farads, amps, s.on, Math.max(0, t - s.from))
}

/** Current into the capacitor at `volts`. Below zero it feeds the computer. */
export const capacitorAmps = (volts: number, amps: number, on: boolean) =>
  on ? (SUPPLY - volts) / OHMS - amps : volts > 0 ? -amps : 0

/* —— The tasks —— */

export type Trouble = 'reboot' | 'tight' | 'big'
export function troubleOf(farads: number, site: Site): Trouble | undefined {
  const { low } = settled(farads, site)
  if (low < REBOOT) return 'reboot'
  if (low < ROOM) return 'tight'
  return farads > site.box ? 'big' : undefined
}

export const FARADS: [number, number] = [300e-6, 10e-3]
/** Too small, so that the first picture already asks for something. */
export const START = 1000e-6
export const FIRST: Site = { amps: 0.05, off: 0.06, box: 2400e-6 }
/** Round 2, second step: the computer draws twice as much. */
export const BUSY: Site = { amps: 0.1, off: 0.06, box: 4700e-6 }
/** What round 3 is compared with. */
export const KNOWN: Site & { farads: number } = { ...FIRST, farads: 1800e-6 }
/** Round 3, two variants per step, so that another try is another task. */
export const NEW_SITES: Site[][] = [
  [{ amps: 0.05, off: 0.12, box: 4700e-6 }, { amps: 0.05, off: 0.1, box: 3900e-6 }],
  [{ amps: 0.05, off: 0.03, box: 1100e-6 }, { amps: 0.05, off: 0.04, box: 1500e-6 }],
]
