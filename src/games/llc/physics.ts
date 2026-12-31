/**
 * Physics of the LLC lesson game. No React here, so it can be unit-tested on its own:
 * `npm test` compares it with the ngspice runs in `sim/llc/reference.json`.
 *
 * `steadyState` solves the tank in the time domain, so it stays right below resonance and past
 * the edge of soft switching, where the usual first-harmonic formula does not.
 * `swing` integrates one dead time. Limits are listed in `sim/README.md`.
 *
 * SI units throughout.
 */
export type Tank = { lr: number; cr: number; lm: number }

/** One moment of operation. `load` is a fraction of full load. */
export type Condition = { vbus: number; load: number }

export const TURNS = 8
export const VOUT = 48
export const FULL_LOAD_OHMS = VOUT ** 2 / 3000
/** Output capacitance of both switches in one leg, taken as linear. */
export const NODE_CAP = 1.6e-9
export const DEAD_TIME = 250e-9
export const TANK: Tank = { lr: 25e-6, cr: 100e-9, lm: 125e-6 }

export const resonance = (t: Tank) => 1 / (2 * Math.PI * Math.sqrt(t.lr * t.cr))

/** The gain, n·Vout / Vbus, that gives 48 V from this bus voltage. */
export const neededGain = (vbus: number, ratio = TURNS) => (ratio * VOUT) / vbus

/* —— Steady state —— */

/** Tank state at the end of a half cycle, for a 1 V bus. Multiply by the bus voltage. */
export type Steady = {
  /** n·Vout / Vbus. */
  gain: number
  /** Resonant and magnetising current when the switch turns off, in A per bus volt. */
  ir: number
  im: number
  /** Resonant capacitor voltage at that moment, per bus volt. */
  vc: number
  rms: number
}

const STEPS = 32
const EPS = 1e-9

/** Tank currents at a moment of the half cycle, per bus volt. */
export type Moment = { t: number; ir: number; im: number }

/** Runs one half cycle with +1 V on the tank. `vo` is the reflected output voltage. */
function halfCycle(t: Tank, f: number, x: number[], vo: number, moments?: Moment[]) {
  const h = 0.5 / f / STEPS
  const loop = (l: number) => {
    const w = 1 / Math.sqrt(l * t.cr)
    return { w, z: Math.sqrt(l / t.cr), c: Math.cos(w * h), s: Math.sin(w * h) }
  }
  const on = loop(t.lr)
  const off = loop(t.lr + t.lm)
  const share = t.lm / (t.lr + t.lm)
  let [ir, im, vc] = x
  let mode = 0
  let charge = 0
  let square = 0

  const pick = () => {
    const d = ir - im
    if (Math.abs(d) > EPS) return Math.sign(d)
    const free = (1 - vc) * share
    return Math.abs(free) > vo ? Math.sign(free) : 0
  }
  const after = (dt: number, whole: boolean) => {
    const { w, z, c, s } = mode === 0 ? off : on
    const cos = whole ? c : Math.cos(w * dt)
    const sin = whole ? s : Math.sin(w * dt)
    const drive = 1 - mode * vo
    const e = drive - vc
    const i = ir * cos + (e / z) * sin
    return { ir: i, vc: drive - e * cos + ir * z * sin, im: mode === 0 ? i : im + ((mode * vo) / t.lm) * dt }
  }
  // Positive while the present rectifier state still holds.
  const holds = (n: { ir: number; im: number; vc: number }) =>
    mode === 0 ? vo - Math.abs((1 - n.vc) * share) : mode * (n.ir - n.im)

  mode = pick()
  moments?.push({ t: 0, ir, im })
  for (let k = 0; k < STEPS; k++) {
    let left = h
    for (let tries = 0; left > 0 && tries < 4; tries++) {
      let dt = left
      let next = after(dt, dt === h)
      const crossed = holds(next) < 0
      if (crossed) {
        let lo = 0
        let hi = dt
        for (let b = 0; b < 26; b++) {
          const mid = (lo + hi) / 2
          if (holds(after(mid, false)) < 0) hi = mid
          else lo = mid
        }
        dt = hi
        next = after(dt, false)
      }
      charge += ((Math.abs(ir - im) + Math.abs(next.ir - next.im)) / 2) * dt
      square += ((ir * ir + ir * next.ir + next.ir * next.ir) / 3) * dt
      ir = next.ir
      im = next.im
      vc = next.vc
      left -= dt
      if (crossed) {
        if (mode !== 0) ir = im = (ir + im) / 2
        mode = pick()
      }
      moments?.push({ t: (k + 1) * h - left, ir, im })
    }
  }
  const time = STEPS * h
  return { ir, im, vc, rectified: charge / time, rms: Math.sqrt(square / time) }
}

/** Solves a small linear system in place. */
function solveLinear(m: number[][]) {
  const n = m.length
  for (let i = 0; i < n; i++) {
    let p = i
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r
    ;[m[i], m[p]] = [m[p], m[i]]
    for (let r = 0; r < n; r++) {
      if (r === i) continue
      const k = m[r][i] / m[i][i]
      for (let c = i; c <= n; c++) m[r][c] -= k * m[i][c]
    }
  }
  return m.map((row, i) => row[n] / row[i])
}

/**
 * Periodic solution by shooting: after half a cycle the tank state must be its own mirror image
 * and the rectified current must match the load. `near` is a neighbouring solution to start from.
 */
export function steadyState(t: Tank, f: number, load: number, near?: Steady): Steady {
  const ohms = (TURNS ** 2 * FULL_LOAD_OHMS) / load
  const z = Math.sqrt(t.lr / t.cr)
  // Unknowns in volts, so that one step size and one tolerance fit all of them.
  const start = near
    ? [-near.ir * z, -near.im * z, -near.vc, near.gain]
    : [-z / (4 * f * t.lm), -z / (4 * f * t.lm), -1 / (4 * f * ohms * t.cr), 1]
  const evaluate = (x: number[]) => {
    const end = halfCycle(t, f, [x[0] / z, x[1] / z, x[2]], x[3])
    const g = [end.ir * z + x[0], end.im * z + x[1], end.vc + x[2], end.rectified * ohms - x[3]]
    return { x, end, g, size: Math.hypot(...g) }
  }
  let now = evaluate(start)
  for (let n = 0; n < 40 && now.size > 1e-5; n++) {
    const d = 1e-5
    const columns = now.x.map((_, j) => {
      const moved = evaluate(now.x.map((v, i) => (i === j ? v + d : v)))
      return moved.g.map((v, i) => (v - now.g[i]) / d)
    })
    const step = solveLinear(now.g.map((v, i) => [...columns.map((c) => c[i]), -v]))
    let better: typeof now | undefined
    for (let a = 1; a > 0.01 && !better; a /= 2) {
      const x = now.x.map((v, i) => v + a * step[i])
      if (!(x[3] > 0.02)) continue
      const trial = evaluate(x)
      if (trial.size < now.size) better = trial
    }
    // Stuck on a kink: let the circuit run for a few cycles, as it would in reality.
    for (let k = 0; !better && k < 24; k++) {
      const { end, x } = now
      now = evaluate([-end.ir * z, -end.im * z, -end.vc, Math.max(0.02, x[3] + 0.15 * (end.rectified * ohms - x[3]))])
    }
    if (better) now = better
  }
  const { end, x } = now
  return { gain: x[3], ir: end.ir, im: end.im, vc: end.vc, rms: end.rms }
}

/** Both tank currents over the half cycle that ends in `s`. The other half is its mirror image. */
export function halfWave(t: Tank, f: number, s: Steady): Moment[] {
  const moments: Moment[] = []
  halfCycle(t, f, [-s.ir, -s.im, -s.vc], s.gain, moments)
  return moments
}

export type Curve = { f: number[]; at: Steady[] }

/** Solves one load over a frequency range, from high to low so each point starts from the last. */
export function sweep(t: Tank, load: number, fMin: number, fMax: number, step = 2e3): Curve {
  const count = Math.round((fMax - fMin) / step)
  const f = Array.from({ length: count + 1 }, (_, i) => fMin + (i * (fMax - fMin)) / count)
  const at: Steady[] = []
  for (let i = count; i >= 0; i--) at[i] = steadyState(t, f[i], load, at[i + 1])
  return { f, at }
}

const mix = (a: Steady, b: Steady, k: number): Steady => ({
  gain: a.gain + (b.gain - a.gain) * k,
  ir: a.ir + (b.ir - a.ir) * k,
  im: a.im + (b.im - a.im) * k,
  vc: a.vc + (b.vc - a.vc) * k,
  rms: a.rms + (b.rms - a.rms) * k,
})

/** Reads a curve between its points. Every curve here has evenly spaced frequencies. */
export function readCurve(curve: Curve, f: number): Steady {
  const last = curve.f.length - 1
  const pos = ((f - curve.f[0]) / (curve.f[last] - curve.f[0])) * last
  const i = Math.max(0, Math.min(last - 1, Math.floor(pos)))
  return mix(curve.at[i], curve.at[i + 1], Math.max(0, Math.min(1, pos - i)))
}

/** The curve for a load between two solved ones. */
const blendCurves = (a: Curve, b: Curve, k: number): Curve => ({
  f: a.f,
  at: a.at.map((s, i) => mix(s, b.at[i], k)),
})

/** Loads that are solved. Further apart than this, a blend of two curves grows a second summit. */
const LOADS = [0.1, 0.13, 0.17, 0.22, 0.29, 0.38, 0.5, 0.62, 0.75, 0.88, 1]

/** Curves of one tank for any load from 10 to 100 %. Each load is solved when it is first needed. */
export function curvesOf(t: Tank, fMin: number, fMax: number): (load: number) => Curve {
  const solved = new Map<number, Curve>()
  const solve = (load: number) => {
    const known = solved.get(load) ?? sweep(t, load, fMin, fMax)
    solved.set(load, known)
    return known
  }
  return (load) => {
    const i = LOADS.findIndex((l) => l >= load - 1e-9)
    if (i <= 0 || LOADS[i] - load < 1e-9) return solve(LOADS[Math.max(0, i)])
    return blendCurves(solve(LOADS[i - 1]), solve(LOADS[i]), (load - LOADS[i - 1]) / (LOADS[i] - LOADS[i - 1]))
  }
}

/**
 * Highest frequency that gives `need` on the falling side of the curve, as a controller would
 * find it coming down from the top. Undefined when the curve never gets there.
 */
export function regulate(curve: Curve, need: number): number | undefined {
  const { f, at } = curve
  for (let i = f.length - 1; i > 0; i--) {
    const high = at[i].gain
    const low = at[i - 1].gain
    if (high > need) return undefined
    if (low >= need) return f[i] - ((need - high) / (low - high)) * (f[i] - f[i - 1])
  }
  return undefined
}

/* —— Dead time —— */

export type SwingStart = {
  vbus: number
  ir: number
  im: number
  capVolts: number
  /** n·Vout, which clamps the transformer while the rectifier conducts. */
  reflected: number
}
export type SwingSample = { t: number; volts: number; current: number }

/** Tank state when a switch turns off exactly at the end of the resonant half cycle. */
export function resonantTurnOff(t: Tank, c: Condition): SwingStart {
  const f = resonance(t)
  const loadAmps = c.vbus / TURNS / (FULL_LOAD_OHMS / c.load)
  const im = c.vbus / (4 * f * t.lm)
  return { vbus: c.vbus, ir: im, im, capVolts: loadAmps / (4 * f * TURNS * t.cr), reflected: c.vbus }
}

/**
 * What the switch voltage does if nothing turns on: the tank current moves the charge of both
 * legs, body diodes clamp at the rails, and the rectifier clamps the transformer.
 */
export function swing(t: Tank, s: SwingStart, duration: number, every = 2e-9): SwingSample[] {
  const dt = 0.2e-9
  let volts = s.vbus
  let { ir, im } = s
  let vc = s.capVolts
  const out: SwingSample[] = []
  const keep = Math.round(every / dt)
  const steps = Math.round(duration / dt)
  for (let k = 0; k <= steps; k++) {
    if (k % keep === 0) out.push({ t: k * dt, volts, current: ir })
    const drive = 2 * volts - s.vbus - vc
    const rectified = ir - im
    const conducting = Math.abs(rectified) > 1e-4
    const free = (drive * t.lm) / (t.lr + t.lm)
    const vp = conducting
      ? Math.sign(rectified) * s.reflected
      : Math.max(-s.reflected, Math.min(s.reflected, free))
    ir += ((drive - vp) / t.lr) * dt
    im += (vp / t.lm) * dt
    if (conducting && Math.sign(ir - im) !== Math.sign(rectified)) ir = im
    vc += (ir / t.cr) * dt
    volts = Math.max(0, Math.min(s.vbus, volts - (ir / NODE_CAP) * dt))
  }
  return out
}

/** Switch voltage left when it turns on after the dead time. Zero is soft switching. */
export function voltsAtTurnOn(t: Tank, s: Steady, vbus: number, deadTime = DEAD_TIME) {
  if (s.ir <= 0) return vbus
  const start = { vbus, ir: s.ir * vbus, im: s.im * vbus, capVolts: s.vc * vbus, reflected: s.gain * vbus }
  return swing(t, start, deadTime, deadTime)[1].volts
}

/* —— Whole design —— */

/** With less than this left on a switch, turning it on is as good as free. */
export const SOFT_VOLTS = 20

export type Limits = {
  /** Range the controller may use. */
  fMin: number
  fMax: number
}

/** The output has to be this close to 48 V. */
export const TOLERANCE = 0.5

/** `low` and `high`: the frequency range ends before the output reaches 48 V. */
export type Fault = 'low' | 'high' | 'hard'
export type Outcome = {
  /** Where the controller ends up, at a limit if it cannot reach 48 V. */
  f: number
  vout: number
  voltsLeft: number
  faults: Fault[]
}

/** Runs one condition of a design: find the frequency for 48 V, then check the switches. */
export function tryCondition(t: Tank, c: Condition, curve: Curve, limits: Limits): Outcome {
  const { fMin, fMax } = limits
  const stillHigh = readCurve(curve, fMax).gain > neededGain(c.vbus)
  const f = stillHigh ? fMax : Math.max(fMin, regulate(curve, neededGain(c.vbus)) ?? fMin)
  const s = readCurve(curve, f)
  const vout = (s.gain * c.vbus) / TURNS
  const voltsLeft = voltsAtTurnOn(t, s, c.vbus)
  const faults: Fault[] = []
  if (vout > VOUT + TOLERANCE) faults.push('high')
  if (vout < VOUT - TOLERANCE) faults.push('low')
  if (voltsLeft > SOFT_VOLTS) faults.push('hard')
  return { f, vout, voltsLeft, faults }
}

/** Lowest frequency that still keeps soft switching at this load and bus voltage. */
export function softEdge(t: Tank, curve: Curve, vbus: number, limit = SOFT_VOLTS) {
  // Down from the top: far below the summit there can be stray points where the voltage reaches zero again.
  for (let i = curve.f.length - 1; i >= 0; i--) if (voltsAtTurnOn(t, curve.at[i], vbus) > limit) return curve.f[Math.min(i + 1, curve.f.length - 1)]
  return curve.f[0]
}
