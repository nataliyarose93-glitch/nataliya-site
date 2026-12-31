/**
 * Physics of the level 10 game: a phase-shifted full bridge with a centre-tapped rectifier and an output coil.
 * No React here. `npm test` compares it with the ngspice runs of the drawn circuit in `sim/phase-shift/reference.json`.
 *
 * One period runs like this, and its second half is the mirror image of the first:
 *
 *     left leg open | push | right leg open | current circles | left leg open | push back | …
 *
 * The left leg starts each push (the lagging leg), the right leg ends it (the leading leg). `shift` is how much
 * later the right leg changes over, as a share of half a period: 1 is 180°.
 *
 * SI units. All values are generic.
 */
export const RATIO = 5
export const FREQUENCY = 100e3
export const HALF = 0.5 / FREQUENCY
export const MAGNETIZING = 500e-6
export const CHOKE = 12e-6
/** Rectifier drop. */
export const DROP = 0.9
/** Output capacitance of both switches in one leg, taken as linear. */
export const NODE_CAP = 1.6e-9
export const FULL_LOAD_OHMS = 48 ** 2 / 3000
/** The coil in series with the primary, leakage included. */
export const SERIES = 10e-6

export type Setting = {
  vbus: number
  /** Fraction of full load. */
  load: number
  shift: number
  /** From one switch of a leg being off until the other one closes. */
  dead: number
  series: number
}

/** One moment: both legs' middles, the coil current, the part of it that magnetises, the transformer, the output coil. */
export type Moment = { left: number; right: number; i: number; im: number; vp: number; out: number }
type State = Pick<Moment, 'left' | 'right' | 'i' | 'im' | 'out'>
/** What the switches do: closed to the bus, closed to its return, or both open. */
type Gate = 'upper' | 'lower' | 'open'

const DT = 2e-9
const KEYS = ['left', 'right', 'i', 'im', 'vp', 'out'] as const

/** One step of the circuit. The transformer is ideal around its magnetising inductance, and so are the diodes. */
function advance(s: State, left: Gate, right: Gate, volts: number, { vbus, series }: Setting): Moment {
  const node = (v: number, gate: Gate, amps: number) =>
    gate === 'upper' ? vbus : gate === 'lower' ? 0 : Math.max(0, Math.min(vbus, v + (amps * DT) / NODE_CAP))
  const a = node(s.left, left, -s.i)
  const b = node(s.right, right, s.i)
  const across = a - b
  const sent = s.i - s.im
  const most = s.out / RATIO
  const way = Math.sign(sent) || 1
  // With all of the output coil's current in one winding, that coil helps to set the winding's voltage.
  const held = (across / series + (way * (volts + DROP)) / (RATIO * CHOKE)) / (1 / series + 1 / MAGNETIZING + 1 / (RATIO ** 2 * CHOKE))
  const carried = Math.abs(sent) >= most - 1e-6 && way * held > 0
  const vp = carried ? held : 0
  const im = s.im + (vp / MAGNETIZING) * DT
  const out = Math.max(0, s.out + ((Math.abs(vp) / RATIO - DROP - volts) / CHOKE) * DT)
  let i = carried ? im + (way * out) / RATIO : s.i + ((across - vp) / series) * DT
  i = Math.max(im - out / RATIO, Math.min(im + out / RATIO, i))
  return { left: a, right: b, i, im, vp, out }
}

/**
 * A voltage that is only partly down when the switch closes is heat. All of it back means that the diode of the
 * other switch conducts again, and then the leg connects bus to bus.
 */
export const shorts = ({ leftOver, setting }: Cycle) => leftOver > 0.98 * setting.vbus

export type Cycle = {
  setting: Setting
  volts: number
  /** Left on the switch of each leg when it closes. */
  leftOver: number
  rightOver: number
  /** Coil current when each leg lets go, in the direction that moves its middle the right way. */
  leftAmps: number
  rightAmps: number
  /** Share of a half period in which a push only turns the current round. */
  lost: number
  /** Found within the rounds allowed. */
  settled: boolean
  /** Any time, counted from the left leg's lower switch opening. */
  at: (t: number) => Moment
}

const cycles = new Map<string, Cycle>()

/** The settled period for one setting. */
export const cycleOf = (s: Setting) => remembered(s)

/** What a controller settles at that moves the shift until the output is `want`, or its `most` when that is too little. */
export function steer(s: Omit<Setting, 'shift'>, want: number, most: number): Cycle {
  const limit = { ...s, shift: most }
  const found = remembered(limit, want)
  return found.settled && Math.abs(found.volts - want) < 0.3 ? found : cycleOf(limit)
}

function remembered(s: Setting, want?: number): Cycle {
  const key = [s.vbus, s.load, s.shift, s.dead, s.series, want].join()
  const known = cycles.get(key)
  if (known) return known
  const made = solve(s, want)
  if (cycles.size > 600) cycles.clear()
  cycles.set(key, made)
  return made
}

function solve(limit: Setting, want?: number): Cycle {
  let s = limit
  const ohms = FULL_LOAD_OHMS / s.load
  const steps = Math.round(HALF / DT)
  let opens = Math.round((s.shift * HALF) / DT)
  const gap = Math.round(s.dead / DT)
  const gateLeft = (n: number): Gate => (n < gap ? 'open' : 'upper')
  const gateRight = (n: number): Gate => (n < opens ? 'lower' : n < opens + gap ? 'open' : 'upper')

  let volts = want ?? 40
  let state: State = { left: 0, right: 0, i: 0, im: 0, out: volts / ohms }
  let settled = false
  for (let round = 0; round < 80 && !settled; round++) {
    let now: Moment = { ...state, vp: 0 }
    let sum = 0
    for (let n = 0; n < steps; n++) {
      now = advance(now, gateLeft(n), gateRight(n), volts, s)
      sum += now.out
    }
    const off = volts / ohms - sum / steps
    const gained = now.out - state.out
    settled = round > 4 && Math.abs(off) < 0.03 && Math.abs(gained) < 0.03
    if (settled) break
    // The next half period is the mirror image: what was up is down. The magnetising current has to swing evenly.
    const im = (state.im - now.im) / 2
    const missing = (0.5 * gained * CHOKE) / HALF
    const shift = Math.max(s.dead / HALF, s.shift - (missing * RATIO) / s.vbus)
    if (want === undefined || (shift >= limit.shift && volts + missing < want)) volts = Math.max(0, volts + missing)
    else {
      volts = want
      s = { ...s, shift: Math.min(limit.shift, shift) }
      opens = Math.round((s.shift * HALF) / DT)
    }
    state = { left: s.vbus - now.left, right: s.vbus - now.right, i: now.im - now.i + im, im, out: Math.max(0, now.out + 0.6 * off) }
  }

  const wave = Object.fromEntries(KEYS.map((k) => [k, new Float32Array(steps + 1)])) as Record<(typeof KEYS)[number], Float32Array>
  let now: Moment = { ...state, vp: 0 }
  for (let n = 0; ; n++) {
    for (const k of KEYS) wave[k][n] = now[k]
    if (n === steps) break
    now = advance(now, gateLeft(n), gateRight(n), volts, s)
  }
  wave.vp[0] = wave.vp[1]
  const pushing = wave.vp.findIndex((v, n) => n > gap && v > 0)
  const at = (t: number): Moment => {
    const wrap = (((t / DT) % (2 * steps)) + 2 * steps) % (2 * steps)
    const second = wrap >= steps
    const x = second ? wrap - steps : wrap
    const n = Math.min(steps - 1, Math.floor(x))
    const [left, right, i, im, vp, out] = KEYS.map((k) => wave[k][n] + (wave[k][n + 1] - wave[k][n]) * (x - n))
    return second ? { left: s.vbus - left, right: s.vbus - right, i: -i, im: -im, vp: -vp, out } : { left, right, i, im, vp, out }
  }
  return {
    setting: s,
    volts,
    settled,
    leftOver: s.vbus - wave.left[gap],
    rightOver: s.vbus - wave.right[opens + gap],
    leftAmps: -wave.i[0],
    rightAmps: wave.i[opens],
    lost: Math.max(0, pushing - gap) / steps,
    at,
  }
}

/** Volts on each leg's switch, moment by moment after the other one opened, if nothing closed. */
export function release(leg: 'left' | 'right', { setting: s, volts, at }: Cycle, until: number): number[] {
  let now: Moment = at(leg === 'left' ? 0 : s.shift * HALF)
  const out = [s.vbus - now[leg]]
  for (let t = DT; t <= until + DT / 2; t += DT) {
    now = advance(now, leg === 'left' ? 'open' : 'upper', leg === 'left' ? 'lower' : 'open', volts, s)
    out.push(s.vbus - now[leg])
  }
  return out
}
export const STEP = DT

/** Current that the series coil needs to pull the left leg all the way. */
export const needed = (vbus: number, series: number) => vbus * Math.sqrt(NODE_CAP / series)
