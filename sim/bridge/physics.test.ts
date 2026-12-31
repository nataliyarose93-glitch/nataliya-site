import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  FEWEST, gap, HIGH, KNOWN, loadAmps, LONGEST, LONGEST_PLAIN, lost, LOW, MARGIN, MOST, NEW_JOBS, openings, outputVolts, PLAIN, pulse,
  ratio, RIGHT_TURNS, SHORTEST, shorts, SPAN, stretches, swing, troubleOf, type Setting,
} from '../../src/games/bridge/physics.ts'
import { dotWidth } from '../../src/games/full-bridge/board.ts'

type Four = [number, number, number, number]
type Bridge = {
  ratio: number; dead: number; f: number; bus: number; volts: number
  primary: Four; rectified: Four; amps: Four; coil: [number, number]
}
type Leg = { rg: number; dead: number; closing: number; bus_amps: number }
type Real = { rg: number; dead: number; f: number; ratio: number; bus: number; slow: number; volts: number; bus_amps: number }
const ref: { bridge: Bridge[]; legs: Leg[]; mosfets: Real[] } = JSON.parse(
  readFileSync(new URL('./reference.json', import.meta.url), 'utf8'),
)
const ns = (s: number) => `${Math.round(s * 1e9)} ns`
const near = (ours: number, theirs: number, by: number, what: string) =>
  assert.ok(Math.abs(ours - theirs) < by, `${what}: ${ours}, ngspice ${theirs}`)

for (const b of ref.bridge) {
  // The ideal switches of this netlist open at once.
  const s: Setting = { bus: b.bus, f: b.f, slow: 0, dead: b.dead, turns: b.ratio * RIGHT_TURNS }
  test(`output and waveforms match ngspice: ${b.bus} V, ${b.ratio}:1, open for ${ns(b.dead)}, ${b.f / 1e3} kHz`, () => {
    near(outputVolts(s), b.volts, 0.5, 'output')
    const drawn = stretches(s, 1 / s.f)
    assert.deepEqual(drawn.map((p) => p.push), ['a', 'idle', 'b', 'idle'])
    drawn.forEach(({ push }, i) => {
      if (push !== 'idle') {
        near(push === 'a' ? b.bus : -b.bus, b.primary[i], 2, 'transformer')
        near(pulse(s), b.rectified[i], 0.6, 'pulse')
        // The rest is the magnetising current, which the drawing leaves out.
        near((push === 'a' ? 1 : -1) * (loadAmps(s) / ratio(s)), b.amps[i], 1.3, 'primary current')
      } else near(0, b.rectified[i], 1, 'gap')
    })
    near(2 * swing(s), b.coil[1] - b.coil[0], 0.15, 'swing of the coil current')
  })
}

/** The leg carries 8 A. Anything well above that goes straight from bus to bus. */
for (const l of ref.legs)
  test(`a leg that needs ${ns(l.closing)} and gets ${ns(l.dead)} ends as in ngspice`, () => {
    assert.equal(shorts({ ...KNOWN, slow: l.closing, dead: l.dead }), l.bus_amps > 12)
  })

/** Real switches take a little longer to change over than the slowest one takes to open. */
for (const m of ref.mosfets)
  test(`with MOSFETs that need ${ns(m.slow)} and get ${ns(m.dead)} at ${m.f / 1e3} kHz, the output is between the two estimates on the page`, () => {
    const s: Setting = { bus: m.bus, f: m.f, slow: m.slow, dead: m.dead, turns: m.ratio * RIGHT_TURNS }
    assert.equal(shorts(s), false)
    assert.ok(m.bus_amps < 14, `${m.bus_amps} A from the bus`)
    assert.ok(m.volts < outputVolts(s), `${m.volts} V below ${outputVolts(s)} V`)
    assert.ok(m.volts > outputVolts({ ...s, slow: 0 }), `${m.volts} V above ${outputVolts({ ...s, slow: 0 })} V`)
  })

/* —— The screen —— */

const range = (lo: number, hi: number, by: number) => Array.from({ length: Math.round((hi - lo) / by) + 1 }, (_, i) => lo + i * by)
const DEADS = range(SHORTEST, LONGEST, 10e-9)
const TURNS = range(FEWEST, MOST, 1)
const JOBS = NEW_JOBS.flat()

test('pushes and gaps fill the screen, and a switch still opening is in the push', () => {
  for (const job of [KNOWN, ...JOBS])
    for (const dead of DEADS) {
      const s = { ...KNOWN, ...job, dead }
      const parts = stretches(s)
      if (shorts(s)) {
        assert.equal(parts.length, 1, 'nothing is drawn after a short')
        continue
      }
      parts.slice(1).forEach((p, i) => assert.ok(Math.abs(p.from - parts[i].to) < 1e-12))
      assert.ok(Math.abs(parts[parts.length - 1].to - SPAN) < 1e-12)
      for (const o of openings(s)) assert.ok(parts.some((p) => p.push === o.push && o.from > p.from && Math.abs(o.to - p.to) < 1e-12))
    }
})

test('the bridge, the diodes and the output keep their order in dot size, and the capacitor stays the smallest', () => {
  for (const s of [...range(PLAIN.dead, LONGEST_PLAIN, 50e-9).map((dead) => ({ ...PLAIN, dead })), ...DEADS.filter((d) => d >= KNOWN.slow).map((dead) => ({ ...KNOWN, dead }))]) {
    const out = loadAmps(s)
    assert.ok(dotWidth(swing(s)) < 0.7 * dotWidth(out / ratio(s)))
    assert.ok(dotWidth(out / ratio(s)) < dotWidth(out / 2) && dotWidth(out / 2) < dotWidth(out))
  }
})

/* —— The tasks —— */

test('every task can be solved, and neither end of a slider does it', () => {
  const dead = DEADS.filter((d) => !troubleOf({ ...KNOWN, dead: d }))
  assert.ok(dead.length > 3 && dead.length < DEADS.length / 3, `${dead.map(ns)}`)
  const turns = TURNS.filter((t) => !troubleOf({ ...KNOWN, turns: t }))
  assert.ok(turns.length > 2 && turns.length < TURNS.length / 3, `${turns}`)
  for (const job of JOBS) {
    const good = DEADS.flatMap((d) => TURNS.filter((t) => !troubleOf({ ...job, dead: d, turns: t })))
    const share = good.length / (DEADS.length * TURNS.length)
    assert.ok(share > 0.05 && share < 0.25, `${share}`)
    for (const t of TURNS) assert.equal(troubleOf({ ...job, dead: SHORTEST, turns: t }), 'short')
  }
})

test('round 3 follows from round 2: the old design fails, and margin first, then turns, solves it', () => {
  for (const job of JOBS) {
    const old = { ...KNOWN, ...job }
    assert.notEqual(troubleOf(old), undefined)
    const dead = job.slow + MARGIN + 10e-9
    const turns = TURNS.filter((t) => !troubleOf({ ...job, dead, turns: t }))
    assert.ok(turns.length >= 2, `${turns}`)
  }
})

test('a pass always has the margin, whatever the voltage', () => {
  for (const job of [KNOWN, ...JOBS])
    for (const dead of DEADS) for (const turns of TURNS) {
      const s = { ...job, dead, turns }
      if (troubleOf(s)) continue
      assert.ok(gap(s) >= MARGIN - 1e-12 && outputVolts(s) >= LOW && outputVolts(s) <= HIGH)
    }
})

test('each cause is named right', () => {
  assert.equal(troubleOf({ ...KNOWN, dead: 110e-9 }), 'short')
  assert.equal(troubleOf({ ...KNOWN, dead: 140e-9 }), 'thin')
  assert.equal(troubleOf({ ...KNOWN, dead: 400e-9 }), 'gap')
  assert.equal(troubleOf({ ...KNOWN, turns: 40 }), 'turns')
  assert.equal(troubleOf({ ...KNOWN, turns: 26 }), 'high')
})

test('the numbers on the page', () => {
  const volts = (change: Partial<Setting> = {}) => outputVolts({ ...KNOWN, ...change }).toFixed(1)
  assert.deepEqual([KNOWN.bus, KNOWN.turns, RIGHT_TURNS, KNOWN.f, KNOWN.slow], [400, 32, 4, 200e3, 120e-9])
  assert.equal(ns(KNOWN.dead), '220 ns')
  assert.equal((KNOWN.bus / KNOWN.turns) * RIGHT_TURNS, 50)
  assert.equal(ns(gap(KNOWN)), '100 ns')
  assert.equal(ns(MARGIN), '50 ns')
  assert.deepEqual([LOW, HIGH], [46, 52])
  assert.equal(lost(KNOWN).toFixed(4), '0.0400')
  assert.equal(lost({ ...KNOWN, f: 400e3 }).toFixed(4), '0.0800')
  assert.equal(volts(), '47.0')
  assert.equal(volts({ f: 400e3 }), '45.0')
  // The careful estimate counts the whole dead time as lost.
  assert.equal(volts({ slow: 0 }), '44.6')
  assert.equal(volts({ turns: 30 }), '50.2')
  assert.equal(volts({ turns: 30, slow: 0 }), '47.6')
})
