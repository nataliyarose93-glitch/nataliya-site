import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  ampsAt, DIODE, FEWEST, filmOf, FIRST, FIRST_TURNS, FULL_AMPS, HENRIES, KNOWN, LEFTOVER, LONGEST, MOST, MOST_AMPS, MOST_VOLTS, NEW_JOBS, PERIOD,
  PRIMARY_TURNS, pump, RATING, SECOND, settle, SHORTEST, SLACK, SPAN, steady, TANK, troubleOf, type Design, type Job, type Tank,
} from '../../src/games/flyback/physics.ts'
import { dotWidth } from '../../src/games/full-bridge/board.ts'

type Hand = { name: string; turns: number; presses: [number, number][]; load: number; t: number[]; v: number[]; i: number[] }
type Settled = { turns: number; duty: number; ohms: number; bus: number; volts: number; peak: number; valley: number; stress: number }
type Screen = Settled & { on: number; rated: number; watts: number; across: (number | null)[]; empty: number; ripple: number }
const ref: { hand: Hand[]; steady: Settled[]; screen: Screen[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

for (const h of ref.hand)
  test(`by hand: ${h.name}`, () => {
    const dt = 2e-8
    let s: Tank = { amps: 0, volts: 0 }
    let k = 0
    h.t.forEach((t, n) => {
      for (; k * dt < t - dt / 2; k++) s = pump(s, h.presses.some(([on, off]) => k * dt >= on - 1e-9 && k * dt < off - 1e-9), PRIMARY_TURNS / h.turns, h.load, dt, 10e-6)
      assert.ok(Math.abs(s.volts - h.v[n]) < 0.35, `${t} s: ${s.volts} V, ngspice ${h.v[n]}`)
      assert.ok(Math.abs(s.amps - h.i[n]) < 0.03, `${t} s: ${s.amps} A, ngspice ${h.i[n]}`)
    })
  })

const near = (ours: number, theirs: number, share: number, what: string) =>
  assert.ok(Math.abs(ours / theirs - 1) < share, `${what}: ${ours.toFixed(3)}, ngspice ${theirs.toFixed(3)}, off by ${((ours / theirs - 1) * 100).toFixed(1)} %`)

for (const s of ref.steady)
  test(`settled: ${s.turns} turns, duty ${s.duty}, ${s.ohms} Ω, bus ${s.bus} V`, () => {
    const ours = steady(s.turns, s.duty, s.ohms, s.bus)
    near(ours.volts, s.volts, 0.08, 'output')
    near(ours.peak, s.peak, 0.06, 'peak current')
    near(ours.stress, s.stress, 0.03, 'switch voltage')
  })

/* —— The screen —— */

for (const s of ref.screen)
  test(`waveforms: ${s.turns} turns, ${(s.on * 1e6).toFixed(1)} µs, ${s.rated} V ${s.watts} W, bus ${s.bus} V`, () => {
    const film = filmOf(s)
    near(film.volts!, s.volts, 0.05, 'output')
    near(Math.max(...film.parts.map((p) => p.amps[1])), s.peak, 0.06, 'peak current')
    assert.ok(Math.abs(film.parts[0].amps[0] - Math.max(0, s.valley)) < 0.02, `lowest current ${film.parts[0].amps[0]}, ngspice ${s.valley}`)
    near(film.bus + film.reflected + film.spike!.volts, s.stress, 0.015, 'top of the spike')
    near(film.bus + film.reflected, s.across[1]!, 0.015, 'switch voltage while the core gives')
    assert.ok(s.across[0]! < 1, 'and next to nothing while it stores')
    const idle = film.parts.filter((p) => p.state === 'empty').reduce((sum, p) => sum + p.to - p.from, 0) / SPAN
    assert.ok(Math.abs(idle - s.empty) < 0.05, `empty for ${idle} of the time, ngspice ${s.empty}`)
    const out = film.output.flat().map(([, v]) => v)
    assert.ok(Math.abs(Math.max(...out) - Math.min(...out) - s.ripple) < 0.12, `ripple ${Math.max(...out) - Math.min(...out)} V, ngspice ${s.ripple}`)
  })

const range = (lo: number, hi: number, by: number) => Array.from({ length: Math.round((hi - lo) / by) + 1 }, (_, i) => lo + i * by)
const TURNS = range(FEWEST, MOST, 1)
const TIMES = range(SHORTEST, LONGEST, 0.1e-6)
const all = (job: Job) => TURNS.flatMap((turns) => TIMES.map((on): Design => ({ ...job, turns, on })))
const JOBS = NEW_JOBS.flat()

test('the waveforms have no gaps, and end where the core is full', () => {
  for (const d of JOBS.flatMap(all)) {
    const film = filmOf(d)
    film.parts.slice(1).forEach((p, i) => {
      assert.ok(Math.abs(p.from - film.parts[i].to) < 1e-12 && p.to > p.from)
      assert.ok(Math.abs(p.amps[0] - film.parts[i].amps[1]) < 1e-9)
    })
    if (film.bursts) assert.equal(film.parts[0].amps[1], FULL_AMPS)
    else {
      assert.ok(Math.abs(film.parts.at(-1)!.to - SPAN) < 1e-12)
      const [first, last] = [film.output[0][0][1], film.output.at(-1)!.at(-1)![1]]
      assert.ok(Math.abs(first - last) < 1e-6, `the output drifts from ${first} to ${last}`)
    }
  }
})

test('a larger current gets larger dots: left, load and right', () => {
  for (const d of [...TURNS.map((turns) => ({ ...KNOWN, turns })), ...JOBS.flatMap(all)]) {
    const film = filmOf(d)
    if (film.bursts || troubleOf(d)) continue
    const peak = Math.max(...film.parts.map((p) => p.amps[1]))
    assert.ok(dotWidth(peak) < dotWidth(film.loadAmps))
    assert.ok(dotWidth(film.loadAmps) < dotWidth((peak * PRIMARY_TURNS) / d.turns))
  }
})

test('what round 1 shows is what it asks about', () => {
  const [store, give, again, last, empty] = FIRST.parts
  assert.deepEqual(FIRST.parts.map((p) => p.state), ['store', 'release', 'store', 'release', 'empty'])
  assert.ok(give.amps[1] > 0.3 * give.amps[0], 'not empty when the switch closes again')
  assert.equal(again.amps[0], give.amps[1])
  assert.ok(again.amps[1] > store.amps[1] && again.amps[1] < FULL_AMPS)
  assert.equal(ampsAt(last.to, last), 0)
  assert.ok(empty.to - empty.from > 3e-6)
  const [falls, rises] = FIRST.output
  assert.ok(falls[0][1] - falls.at(-1)![1] > 0.5 && rises.at(-1)![1] - rises[0][1] > 0.5)
  assert.equal(FIRST.reflected, (PRIMARY_TURNS / FIRST_TURNS) * (12 + DIODE))
})

test('by hand: two to four pushes do it with room to spare, one never does', () => {
  const dt = 2e-8
  const after = (peak: number, pushes: number) => {
    let s: Tank = { amps: 0, volts: LEFTOVER }
    for (let i = 0; i < pushes; i++) {
      while (s.amps < peak) s = pump(s, true, PRIMARY_TURNS / FIRST_TURNS, 0, dt, TANK)
      while (s.amps > 0) s = pump(s, false, PRIMARY_TURNS / FIRST_TURNS, 0, dt, TANK)
    }
    return s.volts
  }
  assert.ok(after(FULL_AMPS - 0.01, 1) < 11)
  for (const [peak, pushes] of [[0.35, 4], [0.4, 3], [0.45, 3], [0.5, 2], [0.55, 2]]) {
    const volts = after(peak, pushes)
    assert.ok(volts >= 11 && volts <= 14, `${pushes} times ${peak} A: ${volts} V`)
  }
})

/* —— The tasks —— */

test('every task can be solved, and guessing rarely does it', () => {
  assert.deepEqual(TURNS.filter((turns) => !troubleOf({ ...KNOWN, turns })), [7])
  const times = TIMES.filter((on) => !troubleOf({ ...KNOWN, ...SECOND, on }))
  assert.ok(times.length >= 5 && times.length < 12, `${times.length}`)
  assert.ok(!times.includes(KNOWN.on))
  for (const job of JOBS) {
    const share = all(job).filter((d) => !troubleOf(d)).length / all(job).length
    assert.ok(share > 0.025 && share < 0.09, `${job.rated} V: ${share}`)
    assert.notEqual(troubleOf({ ...KNOWN, ...job }), undefined, 'the old design fails')
  }
})

test('a pass always has the reserve', () => {
  for (const d of [...all({ ...KNOWN, name: '' }), ...JOBS.flatMap(all)]) {
    if (troubleOf(d)) continue
    const { volts, peak, stress } = settle(d)
    assert.ok(stress <= MOST_VOLTS && peak <= MOST_AMPS && Math.abs(volts / d.rated - 1) <= SLACK)
  }
})

test('each cause is named right', () => {
  const cause = (change: Partial<Design>) => troubleOf({ ...KNOWN, ...change })
  assert.equal(cause({ turns: 4 }), 'low')
  assert.equal(cause({ turns: 8 }), 'high')
  assert.equal(cause({ turns: 11 }), 'full')
  assert.equal(cause({ ...SECOND, on: 5.1e-6 }), 'pierced')
  assert.equal(cause({ ...SECOND, on: 2.5e-6 }), 'low')
  assert.ok(JOBS.some((job) => all(job).some((d) => troubleOf(d) === 'thin')))
})

test('the ways out on the cards work: more turns or time raise the output, less of either lowers it', () => {
  for (const job of [KNOWN, { ...KNOWN, ...SECOND }, ...JOBS])
    for (const turns of TURNS.slice(1)) for (const on of TIMES.slice(1)) {
      const { volts, stress, peak } = settle({ ...job, turns, on })
      assert.ok(volts > settle({ ...job, turns: turns - 1, on }).volts && volts > settle({ ...job, turns, on: on - 0.1e-6 }).volts)
      const shorter = settle({ ...job, turns, on: on - 0.1e-6 })
      assert.ok(stress > shorter.stress && peak > shorter.peak)
    }
})

test('the numbers on the page', () => {
  const { bus, turns, on, rated, watts } = KNOWN
  assert.deepEqual([bus, PRIMARY_TURNS, turns, HENRIES, on, rated, watts, DIODE], [400, 60, 7, 6e-3, 3.3e-6, 12, 24, 0.7])
  assert.deepEqual([MOST_VOLTS, RATING, MOST_AMPS, FULL_AMPS], [640, 800, 0.55, 0.65])
  assert.equal((650 * MOST_VOLTS) / RATING, 520)
  assert.equal(`${(rated * (1 - SLACK)).toFixed(1)}～${(rated * (1 + SLACK)).toFixed(1)}`, '10.8～13.2')
  assert.equal((PERIOD * 1e6).toFixed(1), '15.4')
  const off = PERIOD - on
  const ratio = PRIMARY_TURNS / turns
  const back = (bus * on) / off
  assert.deepEqual([(off * 1e6).toFixed(1), back.toFixed(0), ratio.toFixed(2), (back / ratio - DIODE).toFixed(1)], ['12.1', '109', '8.57', '12.0'])

  const s = settle(KNOWN)
  assert.equal(s.volts.toFixed(1), '12.0')
  assert.ok(s.valley > 0, 'the core never empties')
  assert.equal(ref.screen.find((r) => r.turns === turns && Math.abs(r.on - on) < 1e-9 && r.rated === rated && r.bus === bus)!.volts.toFixed(1), '11.8')
  assert.equal((s.stress - bus - s.reflected).toFixed(0), '47')
  assert.equal(s.stress.toFixed(0), '556')
  const right = ((watts / rated) * PERIOD) / off
  const swing = (bus * on) / HENRIES
  assert.deepEqual([right.toFixed(2), (right / ratio).toFixed(2), swing.toFixed(2)], ['2.55', '0.30', '0.22'])
  assert.deepEqual([s.peak.toFixed(2), s.valley.toFixed(2)], ['0.41', '0.19'])
  const joules = 0.5 * HENRIES * (0.41 ** 2 - 0.19 ** 2)
  assert.deepEqual([(joules * 1e3).toFixed(2), (joules / PERIOD).toFixed(0)], ['0.40', '26'])
  assert.ok(Math.abs(watts + (watts / rated) * DIODE - joules / PERIOD) < 0.5)

  /** With the time that keeps the output where it was. */
  const at = (volts: number) => settle({ ...KNOWN, bus: volts, on: (PERIOD * s.reflected) / (s.reflected + volts) })
  assert.deepEqual([at(430).volts.toFixed(1), at(430).stress.toFixed(0)], ['12.0', '586'])
  assert.deepEqual([at(310).volts.toFixed(1), at(310).peak.toFixed(2)], ['12.0', '0.42'])
})
