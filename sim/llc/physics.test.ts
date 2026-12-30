import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  NODE_CAP,
  resonantTurnOff,
  steadyState,
  sweep,
  swing,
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
