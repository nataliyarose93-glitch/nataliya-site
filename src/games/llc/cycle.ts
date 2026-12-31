/**
 * One period of the LLC bridge, for the drawing and its waveforms. No React here. `npm test` compares it with
 * the ngspice periods in `sim/llc/reference.json`, which come from the circuit as it is drawn.
 *
 * SI units throughout.
 */
import {
  curvesOf, DEAD_TIME, FULL_LOAD_OHMS, halfWave, readCurve, SOFT_VOLTS, steadyState, swing, TANK, TURNS, voltsAtTurnOn,
  sweep, type Condition, type Curve, type Moment, type SwingSample, type Tank,
} from './physics.ts'

/** The parts that a level can change. Without `lm` and `ratio` they are those of level 9. */
export type Parts = { cr: number; lm?: number; ratio?: number }
/** What the player or the task decides. */
export type Setting = Condition & Parts & { f: number }

/** What is solved for each set of parts. The sliders and drawings stay inside. */
export const SOLVED: [number, number] = [32e3, 226e3]

export const tankOf = (cr: number, lm = TANK.lm): Tank => ({ ...TANK, cr, lm })
/** With other turns the tank sees the same load as if it were a larger or smaller one at 8:1. */
const seenLoad = (load: number, ratio = TURNS) => load * (TURNS / ratio) ** 2

const families = new Map<string, (load: number) => Curve>()
const single = new Map<string, Curve>()
/** The gain curve of one set of parts and load. */
export function curveOf({ cr, lm, ratio = TURNS, load }: Parts & Pick<Setting, 'load'>): Curve {
  const tank = tankOf(cr, lm)
  if (ratio === TURNS) {
    const key = `${cr} ${tank.lm}`
    const known = families.get(key) ?? curvesOf(tank, ...SOLVED)
    families.set(key, known)
    return known(load)
  }
  const key = `${cr} ${tank.lm} ${ratio} ${load}`
  const known = single.get(key) ?? sweep(tank, seenLoad(load, ratio), ...SOLVED)
  single.set(key, known)
  return known
}

export type Cycle = {
  /** From one pair closing until it opens, and from there until the other pair closes. */
  on: number
  gap: number
  volts: number
  /** Left on the lower left switch when it closes. */
  left: number
  /** Current in the coil when the upper left switch opens. */
  amps: number
  /** Coil current, the part that stays on the left, and the voltage across the lower left switch. */
  at: (t: number) => { ir: number; im: number; low: number }
}

/** Current of the first half period at `t`, from samples in order. */
function between(moments: Moment[], t: number) {
  const i = Math.max(1, moments.findIndex((m) => m.t >= t))
  const [a, b] = [moments[i - 1], moments[i]]
  const k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1)))
  return { ir: a.ir + (b.ir - a.ir) * k, im: a.im + (b.im - a.im) * k }
}

export function cycleOf(s: Setting): Cycle {
  const tank = tankOf(s.cr, s.lm)
  const steady = steadyState(tank, s.f, seenLoad(s.load, s.ratio), readCurve(curveOf(s), s.f))
  const half = 0.5 / s.f
  const wave = halfWave(tank, s.f, steady)
  const left = voltsAtTurnOn(tank, steady, s.vbus)
  const v = s.vbus
  const fall: SwingSample[] =
    steady.ir > 0
      ? swing(tank, { vbus: v, ir: steady.ir * v, im: steady.im * v, capVolts: steady.vc * v, reflected: steady.gain * v }, DEAD_TIME, 5e-9)
      : []
  // The tank sees the bus turn round when the switch voltage passes the middle, or when the other pair closes.
  const turned = fall.find((x) => x.volts < v / 2)?.t ?? DEAD_TIME
  const early = DEAD_TIME - turned
  const on = half - DEAD_TIME
  const lowAt = (t: number) => {
    if (t <= on) return v
    const i = Math.round((t - on) / 5e-9)
    return fall.length ? fall[Math.min(fall.length - 1, i)].volts : v
  }
  const at = (t: number) => {
    const wrap = ((t % (2 * half)) + 2 * half) % (2 * half)
    const second = wrap >= half
    const u = (wrap + early) % (2 * half)
    const sign = u >= half ? -1 : 1
    const now = between(wave, u >= half ? u - half : u)
    const low = lowAt(second ? wrap - half : wrap)
    return { ir: sign * now.ir * v, im: sign * now.im * v, low: second ? v - low : low }
  }
  return { on, gap: DEAD_TIME, volts: (steady.gain * v) / (s.ratio ?? TURNS), left, amps: steady.ir * v, at }
}

export const loadAmps = (s: Condition, volts: number) => (volts / FULL_LOAD_OHMS) * s.load
/** What the rectifier gives, before the capacitor evens it out. */
export const rectified = ({ ir, im }: { ir: number; im: number }, ratio = TURNS) => Math.abs(ir - im) * ratio

/** The upper diode conducts again when the lower switch closes, which connects bus to bus. With less voltage left it is only heat. */
export const shorts = ({ left }: Cycle, vbus: number) => left > 0.98 * vbus

/** `hot`: the current pulls the right way but runs out. `hard`: it has turned round, and pulls the wrong way. */
export const switching = ({ left, amps }: Cycle): 'soft' | 'hot' | 'hard' => (left <= SOFT_VOLTS ? 'soft' : amps > 0 ? 'hot' : 'hard')
