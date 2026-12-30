import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  CAPACITANCE,
  INDUCTANCE,
  LAMP_OHMS,
  linearLoss,
  outputVolts,
  rippleShape,
  rippleVolts,
  switchingLoss,
} from '../../src/games/how-smps-works/physics.ts'

type Point = { vin: number; duty: number; f: number; vout: number; ripple: number; loss: number }
const ref: { l: number; c: number; r: number; points: Point[] } = JSON.parse(
  readFileSync(new URL('./reference.json', import.meta.url), 'utf8'),
)
const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got / want - 1) <= share, `${what}: got ${got}, ngspice ${want}`)

test('the game and the simulation use the same parts', () => {
  assert.deepEqual([ref.l, ref.c, ref.r], [INDUCTANCE, CAPACITANCE, LAMP_OHMS])
})

for (const p of ref.points) {
  const name = `${p.vin} V, duty ${p.duty.toFixed(3)}, ${p.f / 1e3} kHz`
  test(`matches ngspice at ${name}`, () => {
    near(outputVolts(p.vin, p.duty), p.vout, 0.03, 'output')
    near(rippleVolts(p.vin, p.duty, p.f), p.ripple, 0.06, 'ripple')
    // The heat model is fitted at a 5 V output. Rounds 2 and 3 use it only there.
    if (Math.abs(outputVolts(p.vin, p.duty) - 5) < 0.01)
      near(switchingLoss(p.vin, p.duty, p.f), p.loss, 0.15, 'switch heat')
  })
}

test('the drawn ripple has zero average and the calculated height', () => {
  for (const duty of [0.2, 5 / 12, 0.5, 0.8]) {
    const y = Array.from({ length: 20000 }, (_, i) => rippleShape(12, duty, 1e5, i / 20000))
    const height = Math.max(...y) - Math.min(...y)
    near(height, rippleVolts(12, duty, 1e5), 0.001, 'height')
    assert.ok(Math.abs(y.reduce((a, b) => a + b, 0) / y.length) < height * 1e-3)
  }
})

test('energy balance of the linear supply', () => {
  assert.equal(linearLoss(12, 5), 7)
  assert.equal(linearLoss(12, 5) + 5 * 1, 12 * 1)
})
