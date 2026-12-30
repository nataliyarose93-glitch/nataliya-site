/**
 * Physics of the level 1 and level 4 games: a small synchronous buck converter feeding a resistor.
 * No React here. `npm test` compares it with the ngspice runs in
 * `sim/how-smps-works/reference.json`; limits are listed in `sim/README.md`.
 *
 * SI units, duty as a fraction.
 */
export const INDUCTANCE = 22e-6
export const CAPACITANCE = 22e-6
export const LAMP_OHMS = 5

/** Both switches carry the lamp current in turn, so one resistance covers them. */
const SWITCH_OHMS = 0.033
/** Voltage and current overlap for this long in every cycle. */
const OVERLAP_TIME = 14e-9
/** Lost per cycle whatever the input voltage: the dead-time diode drop and the switch node's capacitance. */
const FIXED_CYCLE_ENERGY = 40e-9

/** Average output of an ideal converter. Real drops lower it by about 1 % here. */
export const outputVolts = (vin: number, duty: number) => vin * duty

/** Inductor ripple current, peak to peak. */
export const rippleAmps = (vin: number, duty: number, f: number, henries = INDUCTANCE) =>
  (vin * duty * (1 - duty)) / (henries * f)

/** Output ripple voltage, peak to peak, with an ideal capacitor and f far above the filter. */
export const rippleVolts = (vin: number, duty: number, f: number, henries = INDUCTANCE) =>
  rippleAmps(vin, duty, f, henries) / (8 * CAPACITANCE * f)

/** Heat in the two switches. */
export function switchingLoss(vin: number, duty: number, f: number, henries = INDUCTANCE) {
  const amps = outputVolts(vin, duty) / LAMP_OHMS
  const conduction = (amps ** 2 + rippleAmps(vin, duty, f, henries) ** 2 / 12) * SWITCH_OHMS
  const perCycle = 0.5 * vin * amps * OVERLAP_TIME + FIXED_CYCLE_ENERGY
  return conduction + perCycle * f
}

/** A linear supply drops the spare voltage across itself while carrying the whole current. */
export const linearLoss = (vin: number, vout: number, amps = vout / LAMP_OHMS) =>
  Math.max(0, vin - vout) * amps

/**
 * One switching period of output ripple around the average, from 0 at `phase` 0.
 * Two parabolas: the capacitor integrates the triangular inductor ripple.
 */
export function rippleShape(vin: number, duty: number, f: number, phase: number, henries = INDUCTANCE) {
  const t = phase - Math.floor(phase)
  const di = rippleAmps(vin, duty, f, henries)
  const scale = di / (f * CAPACITANCE)
  const q =
    t < duty
      ? (t * t) / (2 * duty) - t / 2
      : (t - duty) / 2 - (t - duty) ** 2 / (2 * (1 - duty))
  // Subtract the mean so that the average stays on the output voltage.
  return scale * (q - (1 - 2 * duty) / 12)
}
