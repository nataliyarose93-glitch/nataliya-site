import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { outputVolts, rippleAmps, rippleVolts, switchingLoss } from '../../src/games/how-smps-works/physics.ts'

type Point = { l: number; vin: number; duty: number; f: number; vout: number; ripple: number; loss: number }
const ref: { points: Point[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got / want - 1) <= share, `${what}: got ${got}, ngspice ${want}`)

for (const p of ref.points)
  test(`matches ngspice: ${(p.l * 1e6).toFixed(1)} µH, ${p.vin} V, ${p.f / 1e3} kHz`, () => {
    near(outputVolts(p.vin, p.duty), p.vout, 0.03, 'output')
    // Far below any limit in the game the switching edges hide the ripple.
    if (p.ripple > 1e-3) near(rippleVolts(p.vin, p.duty, p.f, p.l), p.ripple, 0.05, 'ripple')
    // Every design that can pass has less ripple current than this.
    if (rippleAmps(p.vin, p.duty, p.f, p.l) < 1.5) near(switchingLoss(p.vin, p.duty, p.f, p.l), p.loss, 0.24, 'switch heat')
  })
