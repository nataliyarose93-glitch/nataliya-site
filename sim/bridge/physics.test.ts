import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { conductsTogether, outputVolts } from '../../src/games/bridge/physics.ts'

type Bridge = { ratio: number; dead: number; f: number; volts: number; push: number }
type Leg = { rg: number; dead: number; closing: number; bus_amps: number }
const ref: { bridge: Bridge[]; legs: Leg[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))
const ns = (s: number) => `${Math.round(s * 1e9)} ns`

for (const b of ref.bridge)
  test(`output matches ngspice: ${b.ratio}:1, dead time ${ns(b.dead)}, ${b.f / 1e3} kHz`, () => {
    const ours = outputVolts(b.ratio, b.dead, b.f)
    assert.ok(Math.abs(ours - b.volts) < 0.5, `${ours} V, ngspice ${b.volts} V`)
  })

/** The leg carries 8 A. Anything well above that goes straight from bus to bus. */
for (const l of ref.legs)
  test(`a leg that needs ${ns(l.closing)} and gets ${ns(l.dead)} ends as in ngspice`, () => {
    assert.equal(conductsTogether(l.dead, l.closing), l.bus_amps > 12)
  })
