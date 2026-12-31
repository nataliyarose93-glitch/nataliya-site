/**
 * Three lines of a specification and what they do to the supply of level 6: the lowest mains voltage for
 * full power, the load, and how long the output lasts without mains. No React here. `npm test` compares it
 * with the ngspice runs in `sim/spec/reference.json`.
 *
 * Time is in half cycles of the mains, everything else in SI units unless the name says otherwise.
 */
import { BUS, delivered, FINE, HALF_CYCLE, LOWEST, MAINS, neededAmps, SOCKET, SPAN, type Moment, type Run } from '../pfc/physics.ts'

/** Stay this far below the socket's limit. */
export const SOCKET_GOAL = 15.5
/** The mains can always fall further than one night's log shows. A game value. */
export const VOLT_SPARE = 3
/** The lowest mains voltage the supply has to run from. */
export const FLOOR = 176

/** Follows one half cycle after another, with whatever comes in and goes out. */
function follow(farads: number, at: (t: number, bus: number) => { mains: number; amps: number; watts: number }): Run {
  const moments: Moment[] = []
  let bus = BUS
  let stop: Run['stop']
  for (let n = 0; n <= SPAN * FINE; n++) {
    const t = n / FINE
    const wave = Math.SQRT2 * Math.sin(Math.PI * t)
    const now = at(t, bus)
    const { mains, amps, watts } = stop ? { mains: now.mains, amps: 0, watts: 0 } : now
    moments.push({ t, volts: mains * wave, amps: amps * wave, bus, watts })
    if (stop) continue
    const middle = 2 * Math.sin(Math.PI * (t + 0.5 / FINE)) ** 2
    const next = Math.sqrt(Math.max(0, bus * bus + (2 * (delivered(mains, amps) * middle - watts) * HALF_CYCLE) / FINE / farads))
    if (next < LOWEST) {
      bus = LOWEST
      stop = { at: (n + 1) / FINE, volts: LOWEST }
    } else bus = next
  }
  return { moments, stop }
}

/* —— Lowest mains voltage for full power —— */

/** What a customer asks for. */
export type Customer = {
  watts: number
  /** Lowest mains voltage while all of it is needed. */
  busy: number
}
export const FIRST: Customer = { watts: 3000, busy: 212 }
/** Round 3. A retry gets the other one. */
export const NEXT: Customer[] = [{ watts: 2700, busy: 196 }, { watts: 2800, busy: 203 }]

export const KNEE: [number, number] = [FLOOR, 220]
/** The mains sinks evenly between these two moments. In the picture this takes 0.1 s, in a street hours. */
export const SINK: [number, number] = [1, 9]
export const mainsAt = (t: number) => {
  const share = Math.max(0, Math.min(1, (t - SINK[0]) / (SINK[1] - SINK[0])))
  return MAINS + (FLOOR - MAINS) * share
}
/** When the mains passes a voltage on its way down. */
export const momentOf = (volts: number) => SINK[0] + ((MAINS - volts) / (MAINS - FLOOR)) * (SINK[1] - SINK[0])

/** The most the supply can give. Below the knee it falls with the voltage, so the current stays the same. */
export const wattsAt = (mains: number, knee: number, full: number) => full * Math.min(1, mains / knee)
export const ampsAt = (mains: number, knee: number, full: number) => neededAmps(mains, wattsAt(mains, knee, full))
/** The highest current this ever asks for: at the knee, and everywhere below it. Rounded as shown, so 16.0 A never counts as more than 16 A. */
export const mostAmps = (knee: number, full: number) => Math.round(neededAmps(knee, full) * 10) / 10

/** The load is told to take no more than the supply can give. */
export const sinking = (knee: number, full: number): Run =>
  follow(CAPACITOR, (t) => {
    const mains = mainsAt(t)
    return { mains, amps: ampsAt(mains, knee, full), watts: wattsAt(mains, knee, full) }
  })

export type KneeFault = 'socket' | 'tight' | 'weak' | 'slim'
export function kneeFault(knee: number, { watts, busy }: Customer): KneeFault | undefined {
  const most = mostAmps(knee, watts)
  if (most > SOCKET) return 'socket'
  if (most > SOCKET_GOAL) return 'tight'
  if (knee > busy) return 'weak'
  if (knee > busy - VOLT_SPARE) return 'slim'
}

/* —— Hold-up: the mains is gone for a moment —— */

export type Outage = {
  watts: number
  /** In half cycles of 10 ms. */
  lasts: number
  /** Largest capacitor that goes into the case, in F. A game value. */
  room: number
}
export const OUTAGE: Outage = { watts: 3000, lasts: 1, room: 3e-3 }
/** Round 3. A retry gets the other one. */
export const OUTAGES: Outage[] = [{ watts: 2700, lasts: 2, room: 4.8e-3 }, { watts: 2800, lasts: 1.5, room: 4.1e-3 }]
/** Capacitor while the mains only sinks. */
export const CAPACITOR = 2.4e-3
/** What an old capacitor has left. Data sheets often call it worn out at this point. */
export const AGED = 0.8
/**
 * The bus swings twice per mains cycle, and a quarter of a half cycle after a zero crossing it is at its
 * lowest. An outage that begins there needs the most from the capacitor.
 */
export const CUT = 2.25

/**
 * The bus over an outage. Afterwards the supply draws the most it may until the capacitor has got back what
 * it gave; the last half cycle of that takes only what is still missing.
 */
export function outage({ watts, lasts }: Outage, farads: number): Run {
  const usual = neededAmps(MAINS, watts)
  const back = CUT + lasts
  let amps = usual
  return follow(farads, (t, bus) => {
    const gone = t >= CUT && t < back
    if (t === back) amps = SOCKET_GOAL
    else if (t > back && Number.isInteger(t)) {
      const missing = (farads * (BUS ** 2 - bus ** 2)) / 2 / HALF_CYCLE
      amps = Math.min(SOCKET_GOAL, neededAmps(MAINS, watts + missing))
    }
    return { mains: gone ? 0 : MAINS, amps: gone ? 0 : amps, watts }
  })
}
export const lowestOf = (run: Run) => Math.min(...run.moments.map((m) => m.bus))

export type HoldFault = 'empty' | 'aged' | 'big'
export function holdFault(farads: number, o: Outage): HoldFault | undefined {
  if (outage(o, farads).stop) return 'empty'
  if (outage(o, farads * AGED).stop) return 'aged'
  if (farads > o.room + 1e-9) return 'big'
}

/** Capacitor that falls from one voltage to another in this time. */
export const faradsFor = (watts: number, seconds: number, from: number, to = LOWEST) => (2 * watts * seconds) / (from ** 2 - to ** 2)
