import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { at, breaksAt, GAP, gapOf, HEAT, KNOWN, LOWEST, NEW_JOBS, PEAK, QUIET, RANGE, resultOf, troubleOf, type Job, type Watched } from '../../src/games/gate-drive/jobs.ts'
import { COOL_WAKE, DRIVE, GATE_BREAKS, HOT_WAKE, INNER, LOAD, run, type Sample, type Setting } from '../../src/games/gate-drive/physics.ts'

type Wave = { t: number[]; upper: number[]; lower: number[]; mid: number[]; amps: number[] }
type Run = Setting & { peak: number; bump: number; dip: number; waits: [number, number]; joules: number; waves?: Wave[] }
const { runs }: { runs: Run[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const near = (ours: number, theirs: number, most: number, what: string) =>
  assert.ok(Math.abs(ours - theirs) <= most, `${what}: ${ours}, ngspice ${theirs}`)
const name = (r: Run) => `${r.bus} V, ${r.ohms} Ω, ${(r.dead * 1e9).toFixed(0)} ns, −${r.below} V, threshold ${r.wake} V, ${r.loop * 1e9} nH`

for (const r of runs)
  test(name(r), () => {
    const f = run(r)
    near(f.peak, r.peak, 0.034 * r.peak, 'highest voltage')
    near(f.bump, r.bump, 0.1, 'lifted gate')
    near(f.dip, r.dip, 0.02, 'lowest gate voltage')
    f.waits.forEach(([shut, open], i) => near(open - shut, r.waits[i], [0.9e-9, 1.6e-9][i], 'gap'))
    near(f.joules, r.joules, (r.ohms < 6 ? 0.125 : 0.083) * r.joules, 'heat')
    for (const w of r.waves ?? [])
      w.t.forEach((t, k) => {
        const close = f.samples.filter((s) => Math.abs(s.t - t) < 1.6e-9)
        const off = (pick: (s: Sample) => number, value: number) => Math.min(...close.map((s) => Math.abs(pick(s) - value)))
        assert.ok(off((s) => s.volts.lower, w.mid[k]) < 10, `middle at ${t}`)
        assert.ok(off((s) => s.amps.upper, w.amps[k]) < 1, `current at ${t}`)
        assert.ok(off((s) => s.gate.upper, w.upper[k]) < 0.15 && off((s) => s.gate.lower, w.lower[k]) < 0.15, `gates at ${t}`)
      })
  })

test('settings that win in the game and miss a limit in ngspice are within 4 % of it, and 0.1 V for the lifted gate', () => {
  const khz = (r: Run) => (r.loop === 20e-9 ? 120 : r.loop === 10e-9 ? 200 : 180)
  const wins = runs.filter((r) => r.bus === 400 && !troubleOf(resultOf({ setting: r, khz: khz(r) }), r.wake < COOL_WAKE ? 'gate' : 'speed'))
  assert.ok(wins.length > 15)
  const misses = wins.flatMap((r) => {
    const watts = r.joules * khz(r) * 1e3
    if (r.bump >= r.wake - (r.wake < COOL_WAKE ? QUIET - 0.1 : 0) || r.dip < LOWEST - 0.05) assert.fail(name(r))
    if (r.peak <= PEAK && watts <= HEAT + 0.05) return []
    assert.ok(r.peak < 1.02 * PEAK && watts < 1.04 * HEAT, `${name(r)}: ${r.peak} V, ${watts} W`)
    return [`${r.ohms} Ω, ${-r.below} V, ${khz(r)} kHz`]
  })
  assert.deepEqual([...new Set(misses)], [
    '9 Ω, 0 V, 120 kHz', '14 Ω, 0 V, 120 kHz', '8 Ω, -3 V, 200 kHz', '10 Ω, -3 V, 180 kHz',
    '7 Ω, -2 V, 200 kHz', '9 Ω, -4 V, 200 kHz', '8 Ω, -1.5 V, 180 kHz', '11 Ω, -4 V, 180 kHz',
  ])
})

const steps = ([low, high]: readonly [number, number], step = 1) => Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step)
const ohms = steps(RANGE.ohms)
const belows = steps(RANGE.below, 0.5)
const trouble = (job: Job, watched: Watched) => troubleOf(resultOf(job), watched)

test('round 1: the gate rests while the middle falls, and less resistance makes a higher spike', () => {
  for (const o of ohms) {
    const { samples, at: [, on, off], setting } = run(at({ ohms: o }).setting)
    const rise = samples.filter((s) => s.t > on && s.t < off)
    const falls = rise.filter((s) => s.volts.lower < 0.9 * setting.bus && s.volts.lower > 0.05 * setting.bus)
    const slope = (list: Sample[]) => (list[list.length - 1].gate.lower - list[0].gate.lower) / (list[list.length - 1].t - list[0].t)
    const before = rise.filter((s) => s.gate.lower > 1 && s.t < falls[0].t)
    if (o >= 8) assert.ok(slope(falls) < 0.65 * slope(before), `${o} Ω`)
  }
  const peak = ohms.map((o) => run(at({ ohms: o }).setting).peak)
  peak.forEach((p, i) => assert.ok(!i || p <= peak[i - 1]))
  assert.ok(peak[0] > 1.4 * peak[peak.length - 1])
})

test('round 2: a middle resistance, and a wait that lets the upper gate empty', () => {
  assert.equal(trouble(at({ ohms: 5 }), 'speed'), 'spike')
  assert.equal(trouble(at({ ohms: RANGE.ohms[1] }), 'speed'), 'hot')
  assert.ok(ohms.filter((o) => !trouble(at({ ohms: o }), 'speed')).length >= 5)

  const waits = steps([20, 200], 2)
  const results = waits.map((ns) => resultOf(at({ dead: ns * 1e-9 })))
  const troubles = results.map((r) => troubleOf(r, 'gap'))
  assert.equal(trouble(at({ dead: 40e-9 }), 'gap'), 'both')
  assert.deepEqual([...new Set(troubles)], ['both', 'lifted', 'narrow', undefined, 'wide'])
  const good = results.filter((_, i) => !troubles[i])
  assert.ok(good.length >= 18)
  for (const r of good) {
    const [, [shut, open]] = r.film.waits
    assert.ok(open - shut > 40e-9 && r.film.bump < COOL_WAKE - 0.25)
  }
})

test('the same setting is lifted into a short once the chip is hot, and round 3 says so', () => {
  for (const o of ohms.filter((v) => !trouble(at({ ohms: v }), 'speed'))) assert.equal(trouble(at({ ohms: o, wake: HOT_WAKE }), 'speed'), 'lifted')
})

test('round 3: the old setting fails, and what wins has room', () => {
  for (const [step, jobs] of NEW_JOBS.entries())
    for (const job of jobs) {
      const old = [at({}, job), ...(step ? [at({ below: 3 }, job)] : [])]
      for (const o of old) assert.ok(trouble(o, 'gate'))
      const wins = (step ? ohms : [KNOWN.setting.ohms]).flatMap((o) => belows.filter((b) => !trouble(at({ ohms: o, below: b }, job), 'gate')).map((b) => [o, b]))
      assert.ok(wins.length >= 5, `${job.khz} kHz: ${wins.join(' ')}`)
      for (const [o, b] of wins) {
        const { film } = resultOf(at({ ohms: o, below: b }, job))
        assert.ok(film.bump <= film.setting.wake - QUIET + 0.05 && film.dip >= LOWEST - 0.05)
        assert.ok(film.waits.every(([shut, open]) => open - shut > 60e-9))
      }
      // Whatever negative voltage won the step before still leaves a resistance that wins this one.
      if (step) for (const b of [2, 3, 4]) assert.ok(wins.some(([, w]) => w === b))
    }
  assert.ok(NEW_JOBS.every(([a, b]) => JSON.stringify(a) !== JSON.stringify(b)))
})

test('a leg that breaks does so while the lower switch takes over or lets go', () => {
  const [hot] = NEW_JOBS[0]
  for (const [job, watched, what] of [[at({}, hot), 'gate', 'lifted'], [at({ below: 8 }, hot), 'gate', 'pierced'], [at({ below: 7 }, hot), 'gate', 'pierced'], [at({ dead: 40e-9 }), 'gap', 'both'], [at({ dead: 60e-9 }), 'gap', 'lifted']] as const) {
    const r = resultOf(job)
    assert.equal(troubleOf(r, watched), what)
    const t = breaksAt(r, what)!
    assert.ok(what === 'pierced' ? t > r.film.at[2] - 20e-9 : t > r.film.at[1] && t < r.film.at[1] + 80e-9, `${what} at ${t}`)
    if (what === 'lifted') assert.ok(r.film.samples.find((s) => s.t >= t)!.gate.upper > job.setting.wake, 'the drawing shows the upper switch conducting')
  }
})

test('the numbers on the page', () => {
  const round = (v: number, digits = 0) => v.toFixed(digits)
  const [cool, hot, held] = [resultOf(KNOWN), resultOf(at({ wake: HOT_WAKE })), resultOf(at({ wake: HOT_WAKE, below: 3 }))]
  const { film } = cool
  assert.deepEqual([KNOWN.setting.bus, LOAD, DRIVE, KNOWN.setting.ohms, INNER, Math.round(KNOWN.setting.dead * 1e9), KNOWN.khz, KNOWN.setting.loop * 1e9], [400, 20, 15, 12, 3, 120, 120, 20])

  /** The capacitance from drain to gate, as in the model, and its charge between two voltages. */
  const S = (0.25e-9 - 9e-12) / (1 + Math.PI / 2)
  const charge = (from: number, to: number) => {
    let q = 0
    for (let v = from; v > to; v -= 0.01) q += 0.01 * ((v > 0 ? S * Math.tanh(0.5 * v) : S * Math.atan(0.5 * v)) + 0.25e-9 - S)
    return q
  }
  const fall = film.samples.filter((s) => s.t > film.at[1] && s.t < film.at[2] && s.volts.lower < 380 && s.volts.lower > 8)
  assert.equal(round(fall[fall.length - 1].gate.lower, 1), '5.6')
  assert.deepEqual([round((15 - 5.6) / 15, 2), round(charge(5.6, 5.6 - 400) * 1e9), round(6 / 0.63)], ['0.63', '6', '10'])
  const falls = fall[fall.length - 1].t - fall[0].t
  assert.equal(round(falls * 1e9), '11')

  assert.deepEqual([round(15 * 2.25), round((100 * 3.4) / 15), round(Math.log(15 / 3.4), 1)], ['34', '23', '1.5'])
  const [[shut, open], back] = film.waits
  assert.deepEqual([round((shut - film.at[0]) * 1e9), round((open - film.at[1]) * 1e9), gapOf(cool)], ['52', '10', 78])
  assert.equal(round((open - shut - back[1] + back[0]) * 1e9), '14')

  const pushed = charge(0, -400)
  const left = film.samples.find((s) => s.t > film.at[1] && s.volts.lower < 380)!.gate.upper
  assert.deepEqual([round(pushed * 1e9), round(5 / 2, 1), round(film.bump, 1), round(hot.film.bump, 1)], ['5', '2.5', '2.9', '2.9'])
  assert.ok(left > 0.25 && left < 0.45)
  assert.ok(film.bump < COOL_WAKE && hot.film.bump > HOT_WAKE)

  assert.deepEqual([round(film.peak), round((film.peak - 400) / 20), round(film.joules * 1e6), round(cool.watts, 1)], ['461', '3', '147', '17.6'])
  assert.deepEqual([PEAK, HEAT, ...GAP, QUIET, LOWEST, GATE_BREAKS], [520, 20, 60, 100, 1, -6, -8])
  const highest = (ohms: number) => resultOf(at({ ohms, bus: 440 }))
  assert.deepEqual([round(highest(9).film.peak), round(highest(14).watts)], ['539', '22'])

  const swing = 15 + 3
  const gate = 2e-9 * swing + charge(15, -403)
  assert.deepEqual([round(swing / (8 + INNER), 1), round(gate * 1e9), round(gate * swing * 200e3, 2)], ['1.6', '44', '0.16'])

  const steepest = (s: Sample[]) => Math.max(...s.slice(2).map((q, i) => Math.abs(q.volts.lower - s[i].volts.lower)))
  assert.equal(round((380 - 8) / 11.5), '32')
  assert.ok(Math.abs(steepest(film.samples) - 80) < 4)
  assert.ok(steepest(resultOf(at({ ohms: 8, below: 3 }, NEW_JOBS[1][0])).film.samples) > 110)

  assert.deepEqual([round(held.film.bump, 1), round(HOT_WAKE - held.film.bump, 1), round(held.film.dip, 1)], ['-0.2', '2.4', '-4.9'])
})
