import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  curvesOf,
  NODE_CAP,
  resonantTurnOff,
  steadyState,
  sweep,
  swing,
  TANK,
  TURNS,
  voltsAtTurnOn,
  type Steady,
} from '../../src/games/llc/physics.ts'

type Params = { vbus: number; lr: number; cr: number; lm: number; td: number; load: number; f: number }
type Point = { params: Params; vout: number; i_rms: number; v_on: number }
type Swing = { name: string; params: Params; ns: number[]; v: number[] }
const ref: { n: number; cnode: number; points: Point[]; swings: Swing[] } = JSON.parse(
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
      const resonance = 1 / (2 * Math.PI * Math.sqrt(TANK.lr * cr))
      curveFor(load).f.forEach((f, i) => {
        if (f < resonance * 0.7) return
        const got = curveFor(load).at[i].gain
        assert.ok(Math.abs(got / direct.at[i].gain - 1) < 0.01, `load ${load.toFixed(2)}, ${f} Hz: ${got}, solved directly ${direct.at[i].gain}`)
      })
    }
  })
