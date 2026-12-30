/**
 * A 3 kW supply as its specification describes it, for the level 11 game. No React here.
 * `npm test` compares the input current with ngspice. Prices and cooling are game values.
 */
export const POWER = 3000
/** Power factor of a supply with PFC, as in level 6. */
export const PF = 0.99
export const SOCKET = 16
/** Stay this far below the socket's limit. */
export const SOCKET_GOAL = 15.5
/** Share of the cooling that a design has to leave unused. */
export const COOL_SPARE = 0.05
/** The mains can always fall further than one night's log shows. A game value. */
export const VOLT_SPARE = 3

export type Spec = {
  /** Efficiency at 220 V and full load, in percent. */
  efficiency: number
  /** Full power from this mains voltage up. Below it the output falls with the voltage. */
  knee: number
}

/** Everything that goes in and does not come out is heat. */
export const lossOf = (efficiency: number) => POWER * (100 / efficiency - 1)
/** Made up: each step closer to 100 % costs more than the one before. */
export const priceOf = (efficiency: number) => Math.round((200 + 3000 / (100 - efficiency)) / 10) * 10
/** The most it gives at this mains voltage. */
export const powerAt = (volts: number, knee: number) => POWER * Math.min(1, volts / knee)
export const ampsAt = (volts: number, watts: number, efficiency: number) => watts / ((efficiency / 100) * volts * PF)
/** The highest current this specification can ever ask for: at the knee, and everywhere below it. */
export const peakAmps = ({ efficiency, knee }: Spec) => ampsAt(knee, POWER, efficiency)

export type Site = {
  coins: number
  /** Heat the cabinet can carry away, in watts. */
  cooling: number
  evening?: Evening
}
export type Evening = {
  /** Lowest mains voltage while the queue is long and full power is needed. */
  rush: number
  /** Lowest mains voltage of the night, when slower is fine. */
  night: number
}

/** Parts of the evening, as shares of its length. */
export const RUSH = [0.14, 0.5] as const
export const NIGHT = [0.56, 0.92] as const
export const IDLE_WATTS = 900

export function mainsAt({ rush, night }: Evening, t: number) {
  const log: [number, number][] = [
    [0, 226], [0.1, 223], [0.22, rush + 4], [0.33, rush], [0.43, rush + 5], [0.53, rush + 3],
    [0.66, night], [0.76, night + 3], [0.84, night + 1], [0.95, 214], [1, 220],
  ]
  const i = Math.max(1, log.findIndex(([at]) => at >= t))
  const [t0, v0] = log[i - 1]
  const [t1, v1] = log[i]
  return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)
}

export const within = (t: number, [from, to]: readonly [number, number]) => t >= from && t <= to
/** Freezing tomorrow's ice takes whatever it can get, so only the rush hour needs all of it. */
export const wantedAt = (t: number) => (within(t, RUSH) || within(t, NIGHT) ? POWER : IDLE_WATTS)

export type Verdict = 'price' | 'melt' | 'socket' | 'weak' | 'slim' | 'good'
export type Report = { verdict: Verdict; slimIn?: 'heat' | 'amps' | 'volts' }

export function judge(spec: Spec, { coins, cooling, evening }: Site): Report {
  const heat = lossOf(spec.efficiency)
  if (priceOf(spec.efficiency) > coins) return { verdict: 'price' }
  if (heat > cooling) return { verdict: 'melt' }
  if (evening) {
    if (powerAt(evening.rush, spec.knee) < POWER) return { verdict: 'weak' }
    const worst = ampsAt(evening.night, powerAt(evening.night, spec.knee), spec.efficiency)
    if (worst > SOCKET) return { verdict: 'socket' }
    if (worst > SOCKET_GOAL) return { verdict: 'slim', slimIn: 'amps' }
    if (spec.knee > evening.rush - VOLT_SPARE) return { verdict: 'slim', slimIn: 'volts' }
  }
  if (heat > cooling * (1 - COOL_SPARE)) return { verdict: 'slim', slimIn: 'heat' }
  return { verdict: 'good' }
}

/** What the customer asks for first: the best of everything. */
export const WISH: Spec = { efficiency: 98.5, knee: 180 }
export const RANGE = { efficiency: [90, 98.5, 0.5], knee: [170, 230, 1] } as const

export type Task = Site & {
  /** What is already settled and cannot be changed. */
  given?: Partial<Spec>
}
export const EFFICIENCY: Task[] = [
  { coins: 750, cooling: 240 },
  { coins: 1100, cooling: 145 },
]
export const VOLTAGE: Task[] = [
  { coins: 1100, cooling: 145, given: { efficiency: 96 }, evening: { rush: 210, night: 182 } },
  { coins: 900, cooling: 170, given: { efficiency: 95 }, evening: { rush: 211, night: 184 } },
]
export const CONTRACT: Task[] = [
  { coins: 1150, cooling: 145, evening: { rush: 208, night: 181 } },
  { coins: 1250, cooling: 125, evening: { rush: 206, night: 178 } },
]

/** Size of the drawing of the stall. */
export const STALL = { width: 360, height: 176 }
