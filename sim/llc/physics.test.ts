import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  curvesOf,
  DEAD_TIME,
  NODE_CAP,
  resonance,
  resonantTurnOff,
  softEdge,
  steadyState,
  sweep,
  swing,
  TANK,
  TURNS,
  voltsAtTurnOn,
  type Steady,
} from '../../src/games/llc/physics.ts'
import { cycleOf, loadAmps, rectified, shorts, switching } from '../../src/games/llc/cycle.ts'
import {
  CALLS, CLEAR, edgeOf, FALLEN, FARADS, FIRST_JOB, HERTZ, HIGH, lineAbove, LOW, NEW_JOBS, outcomeOf, slipOf, tooLow, voltsAt,
} from '../../src/games/llc/tasks.ts'
import { isGap, PARTS, partAt, timeAt } from '../../src/games/llc/timeline.ts'

type Params = { vbus: number; lr: number; cr: number; lm: number; td: number; load: number; f: number }
type Point = { params: Params; vout: number; i_rms: number; v_on: number }
type Period = { params: Params; volts: number; ns: number[]; ir: number[]; im: number[]; a: number[]; b: number[] }
type Swing = { name: string; params: Params; ns: number[]; v: number[] }
const ref: { n: number; cnode: number; points: Point[]; swings: Swing[]; periods: Period[] } = JSON.parse(
  readFileSync(new URL('./reference.json', import.meta.url), 'utf8'),
)

test('the game and the simulation use the same parts', () => {
  assert.deepEqual([ref.n, ref.cnode], [TURNS, NODE_CAP])
})

const solve = (p: Params): Steady => {
  const above = sweep(p, p.load, p.f, 200e3)
  return steadyState(p, p.f, p.load, above.at[1])
}

for (const { params: p, vout, i_rms, v_on } of ref.points) {
  test(`matches ngspice: ${[p.lr * 1e6, p.cr * 1e9, p.lm * 1e6].map(Math.round).join('/')}, ${p.vbus} V, load ${p.load}, ${p.f / 1e3} kHz`, () => {
    const s = solve(p)
    const volts = (s.gain * p.vbus) / TURNS
    assert.ok(Math.abs(volts / vout - 1) < 0.02, `output ${volts}, ngspice ${vout}`)
    assert.ok(Math.abs((s.rms * p.vbus) / i_rms - 1) < 0.035, `tank current ${s.rms * p.vbus}, ngspice ${i_rms}`)
    const left = voltsAtTurnOn(p, s, p.vbus)
    // Only soft or hard matters to the game, not how many volts are left when it is hard.
    assert.equal(left > 20, v_on > 20, `volts at turn-on ${left}, ngspice ${v_on}`)
  })
}

for (const { name, params: p, ns, v } of ref.swings) {
  test(`dead-time swing matches ngspice: ${name}`, () => {
    const got = swing(p, resonantTurnOff(p, p), p.td)
    const at = (volts: (i: number) => number) => ns.findIndex((_, i) => volts(i) < 20) * 10
    const mine = at((i) => got[Math.round(ns[i] / 2)].volts)
    const theirs = at((i) => v[i])
    assert.ok(Math.abs(mine - theirs) <= 40, `reaches zero after ${mine} ns, ngspice ${theirs} ns`)
  })
}

for (const cr of [47e-9, 100e-9, 220e-9])
  test(`a load between two solved ones still gives one summit: ${Math.round(cr * 1e9)} nF`, () => {
    const curveFor = curvesOf({ ...TANK, cr }, 36e3, 226e3)
    for (let load = 0.1; load < 1; load += 0.03) {
      // The game never shows more than about this gain.
      const gains = curveFor(load).at.map((s) => Math.min(s.gain, 2.5))
      const summits = gains.filter((g, i) => i > 0 && i < gains.length - 1 && g > gains[i - 1] + 1e-6 && g >= gains[i + 1])
      assert.ok(summits.length <= 1, `load ${load.toFixed(2)} has ${summits.length} summits`)
      const direct = sweep({ ...TANK, cr }, load, 36e3, 226e3)
      curveFor(load).f.forEach((f, i) => {
        if (f < resonance({ ...TANK, cr }) * 0.7) return
        const got = curveFor(load).at[i].gain
        assert.ok(Math.abs(got / direct.at[i].gain - 1) < 0.01, `load ${load.toFixed(2)}, ${f} Hz: ${got}, solved directly ${direct.at[i].gain}`)
      })
    }
  })

for (const { params: p, volts, ns, ir, im, a, b } of ref.periods)
  test(`one period of the game matches ngspice: ${p.vbus} V, load ${p.load}, ${Math.round(p.cr * 1e9)} nF, ${Math.round(p.f / 1e3)} kHz`, () => {
    const cycle = cycleOf(p)
    const peak = Math.max(...ir.map(Math.abs))
    // The one setting where the current just runs out. How far the voltage gets then is a matter of a few ns.
    const close = switching(cycle) === 'hot'
    assert.ok(Math.abs(cycle.volts - volts) < 1.1, `output ${cycle.volts}, ngspice ${volts}`)
    ns.forEach((t, i) => {
      const now = cycle.at(t * 1e-9)
      assert.ok(Math.abs(now.ir - ir[i]) < 0.6 + 0.05 * peak, `coil ${now.ir} A at ${t} ns, ngspice ${ir[i]}`)
      assert.ok(Math.abs(now.im - im[i]) < 1.1, `magnetising ${now.im} A at ${t} ns, ngspice ${im[i]}`)
      for (const theirs of [a[i], p.vbus - b[i]])
        assert.ok(Math.abs(now.low - theirs) < (close ? 30 : 10), `switch ${now.low} V at ${t} ns, ngspice ${theirs}`)
    })
  })

const steps = ([a, b]: [number, number]) => Array.from({ length: 121 }, (_, i) => a * (b / a) ** (i / 120))

test('what goes to the right on average is what the load takes', () => {
  for (const f of [60e3, 80e3, 110e3]) {
    const s = { ...FALLEN, f }
    const cycle = cycleOf(s)
    const n = 4000
    let sum = 0
    for (let i = 0; i < n; i++) sum += rectified(cycle.at(i / n / f))
    assert.ok(Math.abs(sum / n / loadAmps(s, cycle.volts) - 1) < 0.03, `${f} Hz: ${sum / n} A`)
  }
})

test('the drawn period runs through the circuit in order, and ends where it began', () => {
  const cycle = cycleOf(FALLEN)
  let last = -1
  for (let u = 0; u < 1; u += 0.001) {
    const t = timeAt(u, partAt(u), cycle)
    assert.ok(t > last)
    last = t
  }
  assert.ok(Math.abs(timeAt(1, PARTS[3], cycle) * FALLEN.f - 1) < 1e-9)
  assert.deepEqual(PARTS.map((p) => isGap(p.phase)), [false, true, false, true])
})

test('in round 1 the lamp never gets an absurd voltage, and the whole bus is left past the summit', () => {
  const settings = steps(HERTZ).map((f) => ({ ...FALLEN, f }))
  assert.ok(Math.max(...settings.map(voltsAt)) < 58)
  assert.ok(voltsAt(FALLEN) < 32)
  const hard = settings.map(cycleOf).filter((c) => switching(c) === 'hard')
  assert.ok(hard.length > 10)
  for (const c of hard) assert.equal(c.left, FALLEN.vbus)
})

CALLS.forEach(({ world, from }, i) =>
  test(`round 2, step ${i + 1}: it does not start solved, can be solved, and every solution keeps its distance`, () => {
    const at = (f: number) => ({ ...world, f, cr: FALLEN.cr })
    assert.ok(slipOf(at(from)))
    const good = steps(HERTZ).filter((f) => !slipOf(at(f)))
    assert.ok(good.length >= 6, `${good.length} of 121`)
    for (const f of good) assert.ok(f > CLEAR * edgeOf(at(f)))
  }))

test('round 2: the right voltage on the wrong side of the summit is no win', () => {
  const wrong = steps(HERTZ).map((f) => ({ ...CALLS[0].world, f, cr: FALLEN.cr })).filter((s) => s.f < edgeOf(s) && voltsAt(s) > LOW && voltsAt(s) < HIGH)
  assert.ok(wrong.length > 0)
  for (const s of wrong) assert.equal(slipOf(s), 'hard')
})

test('a voltage that is only partly down is heat, and a short needs all of it', () => {
  const at = (f: number) => cycleOf({ ...CALLS[0].world, f, cr: FALLEN.cr })
  const edge = edgeOf({ ...CALLS[0].world, cr: FALLEN.cr })
  const near = at(edge - 700)
  assert.ok(near.left > 20 && !shorts(near, 300), `${near.left} V`)
  assert.ok(shorts(at(edge - 6e3), 300))
  assert.ok(!shorts(at(edge + 100), 300))
})

test('round 3: every step can be solved, and what solved the one before never does', () => {
  const wins = (job: typeof FIRST_JOB) => steps(FARADS).filter((cr) => !outcomeOf(cr, job).trouble)
  const rounds = [[FIRST_JOB], ...NEW_JOBS]
  rounds.forEach((jobs, i) => {
    for (const job of jobs) {
      const good = wins(job)
      assert.ok(good.length >= 12, `${job.outage} V: ${good.length} of 121`)
      for (const cr of good) {
        const { edge, outage, night } = outcomeOf(cr, job)
        assert.ok(outage.f >= CLEAR * edge && [outage, night].every((s) => voltsAt(s) >= LOW && voltsAt(s) <= HIGH && s.f >= job.fMin && s.f <= job.fMax))
      }
      for (const before of i ? rounds[i - 1] : []) for (const cr of wins(before)) assert.ok(outcomeOf(cr, job).trouble, `${cr} F solves ${before.outage} V and ${job.outage} V`)
    }
  })
})

test('round 3: the smallest capacitor ends past the summit, not merely short of power', () => {
  for (const job of NEW_JOBS[1]) assert.equal(outcomeOf(FARADS[0], job).trouble, 'over')
})

test('round 2: the card never gives the number that the slider shows', () => {
  let close = 0
  for (const { world } of CALLS)
    for (const f of steps(HERTZ)) {
      const s = { ...world, f, cr: FALLEN.cr }
      if (slipOf(s) !== 'hard') continue
      const [slider, line] = [f, edgeOf(s)].map((v) => (v / 1e3).toFixed(0))
      if (!shorts(cycleOf(s), s.vbus)) assert.notEqual(line, slider)
      else {
        assert.notEqual(Number(lineAbove(f, edgeOf(s))), Number(slider))
        if (line === slider) close++
      }
    }
  assert.ok(close > 0)
})

test('round 3: the card never gives the same number for the danger line and for the chip', () => {
  let close = 0
  for (const job of [FIRST_JOB, ...NEW_JOBS.flat()])
    for (const cr of steps(FARADS)) {
      const { trouble, edge, outage } = outcomeOf(cr, job)
      if (trouble !== 'over') continue
      const whole = [edge, outage.f].map((f) => (f / 1e3).toFixed(0))
      if (shorts(cycleOf(outage), outage.vbus)) {
        assert.notEqual(whole[0], whole[1])
        continue
      }
      const said = tooLow(outage.f, edge).match(/[\d.]+/g)!
      assert.equal(new Set(said).size, said.length)
      if (whole[0] === whole[1]) close++
    }
  assert.ok(close > 0)
})

test('the worked examples on the page', () => {
  const s = { vbus: 400, load: 1, f: 110e3, cr: 100e-9 }
  const cycle = cycleOf(s)
  assert.equal(cycle.amps.toFixed(1), '10.5')
  const needed = (NODE_CAP * s.vbus) / cycle.amps
  assert.equal((needed * 1e9).toFixed(0), '61')
  let zero = 0
  while (cycle.at(cycle.on + zero).low > 1) zero += 1e-9
  assert.ok(Math.abs(zero - needed) < 6e-9, `reaches zero after ${zero}`)
  assert.equal(((NODE_CAP * s.vbus) / DEAD_TIME).toFixed(1), '2.6')
  // Close to the summit the current falls during the gap, so it takes more than that.
  const least = cycleOf({ ...s, f: edgeOf(s) }).amps
  assert.ok(least > 4.5 && least < 5.5, `${least} A`)
  assert.equal((resonance(TANK) / 1e3).toFixed(0), '101')
  assert.equal((resonance({ ...TANK, cr: 82e-9 }) / 1e3).toFixed(0), '111')
  // Parts 5 % small move the dangerous side up by about as much as the resonance.
  const edge = (k: number) => {
    const t = { lr: TANK.lr * k, cr: TANK.cr * k, lm: TANK.lm * k }
    return softEdge(t, sweep(t, 1, 40e3, 80e3, 250), 255)
  }
  const moved = edge(0.95) / edge(1)
  assert.ok(Math.abs(moved - 1.05) < 0.008, `${moved}`)
  assert.equal(((CLEAR / moved - 1) * 100).toFixed(0), '6')
})
