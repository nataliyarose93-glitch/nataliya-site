/**
 * Physics of the level 14 game: heat of the four switches of a soft-switched full bridge (LLC, 3 kW).
 * No React here. `npm test` compares it with ngspice runs of one leg.
 *
 * While the chips are small enough, the magnetising current moves the middle of a leg all the way
 * during the dead time and a switch closes on no voltage. A larger chip holds more charge. Once the
 * current cannot move it in time, the switch closes on what is left and burns it.
 * SI units. All values are generic, typical of public data sheets.
 */

export type Kind = 'si' | 'sic' | 'gan' | 'sic1200'
type Device = {
  rated: number
  /** Cold resistance that the other values belong to. They grow with the size of the chip. */
  ohm: number
  /** How much the resistance grows when the chip is hot. */
  hot: number
  /** Output charge: q1 * tanh(v / v1) + c * v. */
  q1: number
  v1: number
  c: number
  /** Gate charge and the swing of the driver. */
  gate: number
  swing: number
  /** Time the gate needs to let go, in s. It grows with the chip like the charge. */
  wait: number
  /** Drop while the current runs backwards through a switch that is off. */
  back: number
}
export const DEVICES: Record<Kind, Device> = {
  si: { rated: 650, ohm: 65e-3, hot: 2.1, q1: 370e-9, v1: 15, c: 75e-12, gate: 48e-9, swing: 12, wait: 24e-9, back: 0.9 },
  sic: { rated: 650, ohm: 60e-3, hot: 1.25, q1: 40e-9, v1: 40, c: 95e-12, gate: 29e-9, swing: 18, wait: 14e-9, back: 3.4 },
  gan: { rated: 650, ohm: 50e-3, hot: 2, q1: 20e-9, v1: 50, c: 90e-12, gate: 2.8e-9, swing: 6, wait: 5e-9, back: 1.7 },
  sic1200: { rated: 1200, ohm: 75e-3, hot: 1.6, q1: 45e-9, v1: 60, c: 65e-12, gate: 35e-9, swing: 18, wait: 15e-9, back: 3.1 },
}

const charge = (d: Device, n: number, v: number) => n * (d.q1 * Math.tanh(v / d.v1) + d.c * v)
const lnCosh = (x: number) => Math.abs(x) - Math.LN2 + Math.log1p(Math.exp(-2 * Math.abs(x)))
const energy = (d: Device, n: number, v: number) => n * (d.q1 * (v * Math.tanh(v / d.v1) - d.v1 * lnCosh(v / d.v1)) + (d.c * v * v) / 2)

export type Handover = {
  /** Voltage left on the switch when it closes, in V. */
  left: number
  /** Time the middle of the leg needs, in s. */
  travel: number
  /** Heat of one handover, in J. */
  joules: number
}
/** The lower switch needs part of the same wait to take over. The current keeps moving charge meanwhile. */
const GRIP = 0.5
/** Voltage left on the lower switch, `time` after the upper one starts to let go. */
export function leftAfter(kind: Kind, ohm: number, bus: number, amps: number, time: number) {
  const d = DEVICES[kind]
  const n = d.ohm / ohm
  if (time <= d.wait * n) return bus
  let low = 0
  let high = bus
  if (moved(d, n, bus, 0) <= amps * (time - d.wait * n)) return 0
  for (let k = 0; k < 40; k++) {
    const v = (low + high) / 2
    if (moved(d, n, bus, v) > amps * (time - d.wait * n)) low = v
    else high = v
  }
  return low
}
/** Charge that one switch gives up and the other takes in while the middle falls to `v`. */
const moved = (d: Device, n: number, bus: number, v: number) => charge(d, n, bus - v) + charge(d, n, bus) - charge(d, n, v)

/** One leg changes over: `amps` moves the charge of both switches within `dead`. */
export function handover(kind: Kind, ohm: number, bus: number, amps: number, dead: number): Handover {
  const d = DEVICES[kind]
  const n = d.ohm / ohm
  const travel = d.wait * n + moved(d, n, bus, 0) / amps
  const v = leftAfter(kind, ohm, bus, amps, dead + GRIP * d.wait * n)
  const burnt = bus * (charge(d, n, bus) - charge(d, n, bus - v)) - energy(d, n, bus) + energy(d, n, bus - v) + energy(d, n, v)
  return { left: leftAfter(kind, ohm, bus, amps, dead), travel, joules: burnt + amps * d.back * Math.max(0, dead - travel) + d.gate * n * d.swing }
}

export const TANK = 9.8
export const PUSH = 8
/** Dead time that goes with a frequency. Faster designs leave less of it. */
export const deadTime = (f: number) => 60e-9 + 9e-3 / f

export type Heat = Handover & { conduction: number; switching: number; total: number }
/** All four switches. On twice the bus, the same power takes half the current. */
export function heat(kind: Kind, ohm: number, f: number, bus = 400): Heat {
  const share = 400 / bus
  const h = handover(kind, ohm, bus, PUSH * share, deadTime(f))
  // The tank current always passes two switches. Each leg changes over twice a period.
  const conduction = 2 * (TANK * share) ** 2 * ohm * DEVICES[kind].hot
  const switching = 4 * f * h.joules
  return { ...h, conduction, switching, total: conduction + switching }
}
