import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readCurve } from '../../src/games/llc/physics.ts'
import { curveOf, outcome, voltsAt, VOUT, type Chip, type Design } from '../../src/games/power-stage/physics.ts'

type Point = Design & { vbus: number; load: number; f: number; volts: number; amps: number }
const ref: Point[] = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

for (const p of ref) {
  test(`matches ngspice: ${p.ratio} : 1, ${Math.round(p.lm * 1e6)} µH, ${Math.round(p.cr * 1e9)} nF, ${p.vbus} V, load ${p.load}, ${p.f / 1e3} kHz`, () => {
    const curve = curveOf(p, p.load)
    const volts = voltsAt(p, p.vbus, curve, p.f)
    const amps = readCurve(curve, p.f).rms * p.vbus
    assert.ok(Math.abs(volts / p.volts - 1) < 0.025, `output ${volts}, ngspice ${p.volts}`)
    assert.ok(Math.abs(amps / p.amps - 1) < 0.04, `current ${amps}, ngspice ${p.amps}`)
  })
}

const wide: Chip = { min: 33e3, max: 310e3 }
const span = (ratio: number, lm: number, cr: number) => {
  const d = { ratio, lm: lm * 1e-6, cr: cr * 1e-9 }
  const night = outcome(d, { vbus: 420, load: 0.1 }, wide)
  const outage = outcome(d, { vbus: 268, load: 1 }, wide)
  assert.deepEqual([night.end, outage.end], ['ok', 'ok'])
  assert.ok(Math.abs(outage.volts - VOUT) < 0.5)
  return { width: night.f / outage.f, margin: outage.margin, low: outage.f }
}

test('the capacitor moves the range, the magnetising inductance changes its width', () => {
  const big = span(8, 100, 100)
  const small = span(8, 100, 47)
  assert.ok(Math.abs(big.width / small.width - 1) < 0.02, `${big.width} and ${small.width}`)
  assert.ok(small.low > big.low * 1.4)
  assert.ok(small.margin < big.margin, 'a smaller capacitor costs gain')
  const strong = span(8, 75, 100)
  assert.ok(strong.width < big.width * 0.92)
  assert.ok(strong.margin > big.margin)
})

test('the current starts to lead the voltage at the summit, where the marked danger ends', () => {
  for (const ratio of [7, 8.5, 10])
    for (const lm of [60, 110, 180, 360])
      for (const cr of [33, 47, 100, 220]) {
        const { f, at } = curveOf({ ratio, lm: lm * 1e-6, cr: cr * 1e-9 }, 1)
        const summit = f[at.reduce((best, a, i) => (a.gain > at[best].gain ? i : best), 0)]
        const leads = f[at.findLastIndex((a) => a.ir <= 0)] ?? f[0]
        assert.ok(Math.abs(leads / summit - 1) < 0.08, `${ratio} : 1, ${lm} µH, ${cr} nF: ${leads} against ${summit}`)
      }
})
