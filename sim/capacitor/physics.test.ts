import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { neededFarads, REBOOT, ride, step, STRIPE, STRIPES } from '../../src/games/capacitor/physics.ts'

type Gap = { c: number; start: number; stop: number; t: number[]; v: number[] }
type Stripes = { c: number; duty: number; amps: number; low: number; high: number }
const ref: { gaps: Gap[]; stripes: Stripes[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const near = (got: number, want: number, volts: number, what: string) =>
  assert.ok(Math.abs(got - want) <= volts, `${what}: got ${got}, ngspice ${want}`)

for (const g of ref.gaps)
  test(`ride over a ${Math.round((g.stop - g.start) * 1e3)} ms gap with ${Math.round(g.c * 1e6)} µF matches ngspice`, () => {
    const got = ride(g.c, { from: g.start, to: g.stop })
    // ngspice lets the voltage go below zero; here an empty capacitor stays empty.
    g.t.forEach((t, i) => near(got[Math.round(t / 0.5e-3)][1], Math.max(0, g.v[i]), 0.03, `${t} s`))
  })

for (const s of ref.stripes)
  test(`stripes: ${Math.round(s.c * 1e6)} µF, duty ${s.duty}, ${s.amps} A match ngspice`, () => {
    let v = 4.5
    let low = 9
    let high = 0
    const dt = STRIPE / 1000
    for (let k = 0; k < 80_000; k++) {
      v = step(v, s.c, s.amps, k % 1000 < s.duty * 1000 ? STRIPES : undefined, dt)
      if (k >= 79_000) {
        low = Math.min(low, v)
        high = Math.max(high, v)
      }
    }
    near(low, Math.max(0, s.low), 0.02, 'lowest')
    near(high, Math.max(0, s.high), 0.02, 'highest')
  })

test('the smallest capacitor that passes lands exactly on the limit', () => {
  const gap = { from: 0.06, to: 0.12 }
  near(Math.min(...ride(neededFarads(gap), gap).map(([, v]) => v)), REBOOT, 1e-6, 'lowest')
})
