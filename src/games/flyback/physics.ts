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

/* —— One push at a time —— */

/** Output capacitor of the round played by hand, and what is left in it at the start. No single push fills it. */
export const TANK = 22e-6
export const LEFTOVER = 4
export type Tank = { amps: number; volts: number }

/**
 * One small step of the round played by hand. `amps` is the current that the core holds, seen from the
 * primary: with the switch on it flows there, with the switch off it flows in the secondary, times the
 * turns ratio.
 */
export function pump({ amps, volts }: Tank, on: boolean, ratio: number, load: number, dt: number, farads = TANK): Tank {
  const next = on ? amps + (BUS / HENRIES) * dt : Math.max(0, amps - ((ratio * (volts + DIODE)) / HENRIES) * dt)
  const charging = on ? 0 : ((amps + next) / 2) * ratio
  return { amps: next, volts: Math.max(0, volts + ((charging - (volts > 0 ? load : 0)) / farads) * dt) }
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
  /** How long the spike lasts. */
  spike: number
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
  const valley = empties ? 0 : Math.max(0, middle - swing / 2)
  const peak = swing + valley
  const reflected = ratio * (volts + DIODE)
  const clamp = clampAt(volts, peak)
  return {
    volts, peak, valley, reflected, stress: bus + clamp,
    spike: (LEAKAGE * peak) / (clamp - reflected),
  }
}

/* —— On the screen —— */

export type Design = {
  bus: number
  turns: number
  /** Seconds per period with the switch closed. */
  on: number
  /** What the load is made for. */
  rated: number
  watts: number
}
export const PERIOD = 1 / FREQUENCY
/** The time the screen shows. */
export const SPAN = 2 * PERIOD

export const settle = (d: Design) => steady(d.turns, d.on / PERIOD, d.rated ** 2 / d.watts, d.bus)

/** The core stores, gives away what it has, or is empty until the next push. */
export type State = 'store' | 'release' | 'empty'
/** `amps` is what the core holds at both ends, as current on the left. In between it goes straight. */
export type Stretch = { from: number; to: number; state: State; amps: [number, number] }
/** What the drawing and the waveforms show. */
export type Film = {
  bus: number
  turns: number
  parts: Stretch[]
  /** What the output puts on top of the bus while the core gives. */
  reflected: number
  /** On top of that right after the switch opens, for so long. */
  spike?: { volts: number; seconds: number }
  loadAmps: number
  /** The output over each part, and its mean. Without them it never got that far. */
  output: [number, number][][]
  volts?: number
  /** The core is full at the end, and the switch does not survive it. */
  bursts?: boolean
}

export const ampsAt = (t: number, s: Stretch) =>
  s.amps[0] + (s.amps[1] - s.amps[0]) * Math.max(0, Math.min(1, (t - s.from) / (s.to - s.from || 1)))

/** The output sinks while the core stores, and climbs while the core gives more than the load takes. */
export function outputOver(parts: Stretch[], turns: number, load: number, farads: number, start: number): [number, number][][] {
  const points = 6
  let volts = start
  return parts.map((s) => {
    const begin = volts
    return Array.from({ length: points + 1 }, (_, i): [number, number] => {
      const t = ((s.to - s.from) * i) / points
      const given = s.state === 'release' ? (PRIMARY_TURNS / turns) * ((s.amps[0] + ampsAt(s.from + t, s)) / 2) * t : 0
      volts = begin + (given - load * t) / farads
      return [s.from + t, volts]
    })
  })
}

export function filmOf(d: Design): Film {
  const { peak, valley, volts, reflected, stress, spike } = settle(d)
  const climb = d.bus / HENRIES
  if (peak > FULL_AMPS) {
    // Every push starts higher than the one before. This is the last one.
    const start = Math.max(0, FULL_AMPS - climb * d.on * 0.9)
    const parts: Stretch[] = [{ from: 0, to: (FULL_AMPS - start) / climb, state: 'store', amps: [start, FULL_AMPS] }]
    return { bus: d.bus, turns: d.turns, parts, reflected, loadAmps: 0, output: [], bursts: true }
  }
  const parts: Stretch[] = []
  for (const from of [0, PERIOD]) {
    const end = from + PERIOD
    const empty = valley > 0 ? end : Math.min(end, from + d.on + (peak * HENRIES) / reflected)
    parts.push({ from, to: from + d.on, state: 'store', amps: [valley, peak] })
    parts.push({ from: from + d.on, to: empty, state: 'release', amps: [peak, Math.max(0, valley)] })
    if (end - empty > 1e-9) parts.push({ from: empty, to: end, state: 'empty', amps: [0, 0] })
  }
  const loadAmps = (volts * d.watts) / d.rated ** 2
  // The same capacitor as in the netlist.
  const farads = 10e-6 + (220e-6 * d.watts) / d.rated ** 2
  // What comes over in a period also leaves in it, or the output would drift.
  const given = parts.filter((p) => p.state === 'release').reduce((sum, p) => sum + ((p.amps[0] + p.amps[1]) / 2) * (p.to - p.from), 0)
  const taken = (given * PRIMARY_TURNS) / d.turns / SPAN
  const middle = (d.on * taken) / farads / 2
  return {
    bus: d.bus, turns: d.turns, parts, reflected, loadAmps, volts,
    spike: { volts: stress - d.bus - reflected, seconds: spike },
    output: outputOver(parts, d.turns, taken, farads, volts + middle),
  }
}

/** The first thing the player sees: a push that is given away only in part, and another one on top of it. */
export const FIRST_TURNS = 4
const FIRST_LOAD = 2.2
const FIRST_FARADS = 10e-6
export const FIRST: Film = (() => {
  const reflected = (PRIMARY_TURNS / FIRST_TURNS) * (12 + DIODE)
  const parts: Stretch[] = []
  let amps = 0
  for (const [from, to, state] of [[0, 6, 'store'], [6, 13, 'release'], [13, 18, 'store'], [18, 40, 'release']] as [number, number, State][]) {
    const slope = (state === 'store' ? BUS : -reflected) / HENRIES
    const end = Math.max(0, amps + slope * (to - from) * 1e-6)
    const at = from * 1e-6 + (end - amps) / slope
    parts.push({ from: from * 1e-6, to: at, state, amps: [amps, end] })
    if (end === 0) parts.push({ from: at, to: to * 1e-6, state: 'empty', amps: [0, 0] })
    amps = end
  }
  return {
    bus: BUS, turns: FIRST_TURNS, parts, reflected, loadAmps: FIRST_LOAD, volts: 12,
    output: outputOver(parts, FIRST_TURNS, FIRST_LOAD, FIRST_FARADS, 12.6),
  }
})()

/* —— Limits of this example —— */

/** The switch is rated for this, and the limit keeps a fifth of it in reserve, spike included. */
export const RATING = 800
export const MOST_VOLTS = 0.8 * RATING
/** The core is full at `FULL_AMPS`. A hot one fills up earlier, so the limit stays below. */
export const MOST_AMPS = 0.55
/** The output may be off by this share. */
export const SLACK = 0.1

export type Trouble = 'full' | 'pierced' | 'high' | 'low' | 'thin'

/** What a real supply would suffer from first. */
export function troubleOf(d: Design): Trouble | undefined {
  const s = settle(d)
  if (s.peak > FULL_AMPS) return 'full'
  if (s.stress > MOST_VOLTS) return 'pierced'
  if (s.volts > d.rated * (1 + SLACK)) return 'high'
  if (s.volts < d.rated * (1 - SLACK)) return 'low'
  if (s.peak > MOST_AMPS) return 'thin'
}

/* —— Tasks —— */

export const FEWEST = 2
export const MOST = 18
export const SHORTEST = 1.5e-6
export const LONGEST = 7e-6

/** What round 2 finds first, and round 3 starts from. */
export const KNOWN: Design = { bus: 400, turns: 7, on: 3.3e-6, rated: 12, watts: 24 }
export type Job = Pick<Design, 'bus' | 'rated' | 'watts'> & { name: string }
export const SECOND: Job = { bus: 400, rated: 15, watts: 24, name: '驱动' }

/** Per step of round 3, and another set for another try. */
export const NEW_JOBS: Job[][] = [
  [
    { bus: 430, rated: 24, watts: 24, name: '风扇' },
    { bus: 420, rated: 28, watts: 24, name: '电机' },
  ],
  [
    { bus: 320, rated: 5, watts: 15, name: '芯片' },
    { bus: 310, rated: 5, watts: 12, name: '芯片' },
  ],
]
