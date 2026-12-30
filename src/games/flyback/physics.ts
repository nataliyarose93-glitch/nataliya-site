/**
 * Physics of the level 7 game: a flyback auxiliary supply fed by the 400 V bus.
 * No React here. `npm test` compares it with the ngspice runs in `sim/flyback/reference.json`.
 *
 * SI units. All values are generic.
 */
export const BUS = 400
export const PRIMARY_TURNS = 60
/** Primary inductance, which is also where the energy sits between store and release. */
export const HENRIES = 6e-3
/** The core saturates here. Above it the inductance collapses, which this model does not follow. */
export const FULL_AMPS = 0.65
/** Drop of the output diode. */
export const DIODE = 0.7

/** Energy in the core at this primary current. */
export const storedJoules = (amps: number) => 0.5 * HENRIES * amps ** 2

/* —— One push at a time —— */

/** Output capacitor of the round played by hand. */
export const TANK = 10e-6
export type Tank = { amps: number; volts: number }

/**
 * One small step of the round played by hand. `amps` is the current that the core holds, seen from the
 * primary: with the switch on it flows there, with the switch off it flows in the secondary, times the
 * turns ratio.
 */
export function pump({ amps, volts }: Tank, on: boolean, ratio: number, load: number, dt: number): Tank {
  const next = on ? amps + (BUS / HENRIES) * dt : Math.max(0, amps - ((ratio * (volts + DIODE)) / HENRIES) * dt)
  const charging = on ? 0 : ((amps + next) / 2) * ratio
  return { amps: next, volts: Math.max(0, volts + ((charging - (volts > 0 ? load : 0)) / TANK) * dt) }
}

/* —— Switching all the time —— */

export const FREQUENCY = 65e3
/** What the clamp across the primary has to absorb: 1.5 % leakage, into 15 kΩ. */
const LEAKAGE = 0.015 * HENRIES
const CLAMP_OHMS = 15e3

export type Steady = {
  volts: number
  /** Current in the core when the switch opens, and when it closes again. */
  peak: number
  valley: number
  /** What the output puts on top of the bus while the core releases its energy. */
  reflected: number
  /** Highest voltage across the switch, with the leakage spike held by the clamp. */
  stress: number
}

/** Where the supply settles with `turns` on the secondary, into a resistor. */
export function steady(turns: number, duty: number, ohms: number, bus = BUS): Steady {
  const ratio = PRIMARY_TURNS / turns
  const swing = (bus * duty) / (HENRIES * FREQUENCY)
  // The core never empties: the turns ratio and the duty set the output.
  const byRatio = ((bus * duty) / (1 - duty)) / ratio - DIODE
  const clampAt = (volts: number, peak: number) => {
    const reflected = ratio * (volts + DIODE)
    return reflected / 2 + Math.sqrt(reflected ** 2 / 4 + 0.5 * LEAKAGE * peak ** 2 * FREQUENCY * CLAMP_OHMS)
  }
  // The core empties every time: the energy per push sets it, less what the clamp burns.
  const watts = 0.5 * HENRIES * swing ** 2 * FREQUENCY
  let byEnergy = 0
  for (let i = 0; i < 6; i++) {
    const left = Math.max(0, watts - clampAt(byEnergy, swing) ** 2 / CLAMP_OHMS)
    byEnergy = (-DIODE + Math.sqrt(DIODE ** 2 + 4 * left * ohms)) / 2
  }
  const empties = byEnergy > byRatio
  const volts = Math.max(byRatio, byEnergy)
  const middle = volts / ohms / (ratio * (1 - duty))
  const peak = empties ? swing : middle + swing / 2
  const reflected = ratio * (volts + DIODE)
  return { volts, peak, valley: empties ? 0 : middle - swing / 2, reflected, stress: bus + clampAt(volts, peak) }
}
