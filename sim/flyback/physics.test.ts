import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PRIMARY_TURNS, pump, steady, type Tank } from '../../src/games/flyback/physics.ts'

type Hand = { name: string; turns: number; presses: [number, number][]; load: number; t: number[]; v: number[]; i: number[] }
type Settled = { turns: number; duty: number; ohms: number; bus: number; volts: number; peak: number; valley: number; stress: number }
const ref: { hand: Hand[]; steady: Settled[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

for (const h of ref.hand)
  test(`by hand: ${h.name}`, () => {
    const dt = 2e-8
    let s: Tank = { amps: 0, volts: 0 }
    let k = 0
    h.t.forEach((t, n) => {
      for (; k * dt < t - dt / 2; k++) s = pump(s, h.presses.some(([on, off]) => k * dt >= on - 1e-9 && k * dt < off - 1e-9), PRIMARY_TURNS / h.turns, h.load, dt)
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
