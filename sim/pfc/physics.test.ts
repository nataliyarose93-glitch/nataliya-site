import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BEAT, BUS, busVolts, EFFICIENCY, leastAmps, MAINS, MAINS_PEAK, shapeOf, SLICES, SOCKET } from '../../src/games/pfc/physics.ts'

type Reference = {
  shapes: { duties: number[]; watts: number; amps: number; powerFactor: number; slices: number[] }[]
  shows: { amps: number[]; mains: number[]; watts: number[]; ends: number[]; lowest: number; highest: number; powerFactor: number }[]
}
const reference: Reference = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, within: number, what: string) =>
  assert.ok(Math.abs(a - b) <= within, `${what}: ${a.toFixed(3)} against ${b.toFixed(3)}`)

for (const run of reference.shapes) {
  const name = `on-times ${run.duties.slice(0, 4).join(' ')} (mirrored)`
  const game = shapeOf(run.duties)
  if (run.watts > 10_000) {
    test(`${name}: the current runs away in both`, () => assert.ok(game.amps > 100 && run.amps > 100))
    continue
  }
  test(name, () => {
    near(game.watts, run.watts, run.watts * 0.03, 'power')
    near(game.amps, run.amps, run.amps * 0.03, 'current')
    near(game.powerFactor, run.powerFactor, 0.005, 'power factor')
    run.slices.forEach((amps, k) => {
      const mine = game.points.filter(([x]) => x > k / SLICES && x < (k + 1) / SLICES).map(([, y]) => y)
      near(mine.reduce((a, b) => a + b, 0) / mine.length, amps, 0.15 + amps * 0.03, `slice ${k}`)
    })
  })
}

reference.shows.forEach((run, n) => {
  test(`bus voltage of show ${n}`, () => {
    let volts = BUS
    let lowest = BUS
    let highest = BUS
    run.amps.forEach((amps, k) => {
      for (let i = 0; i < 200; i++) {
        volts = busVolts(volts, amps, run.mains[k], run.watts[k], (i + 0.5) / 200, BEAT / 200)
        lowest = Math.min(lowest, volts)
        highest = Math.max(highest, volts)
      }
      near(volts, run.ends[k], 5, `after half cycle ${k}`)
    })
    near(lowest, run.lowest, 5, 'lowest')
    near(highest, run.highest, 5, 'highest')
    assert.ok(run.powerFactor > 0.97)
  })
})

test('the bus sits above the mains peak', () => {
  near(MAINS_PEAK, 311, 0.5, 'mains peak')
  assert.ok(BUS > MAINS_PEAK)
})

test('no shape needs less current than a sine', () => {
  for (const { duties } of reference.shapes) {
    const { watts, amps } = shapeOf(duties)
    assert.ok(amps >= leastAmps(watts))
  }
  near(leastAmps(3000), 3000 / MAINS, 1e-9, 'sine')
})

test('round 1 gives 3 kW after losses with more than 1 A to spare', () => {
  const { watts, amps, powerFactor } = shapeOf([26, 21.5, 17, 14, 14, 17, 21.5, 26].map((d) => d / 100))
  assert.ok(watts * EFFICIENCY >= 3000)
  assert.ok(powerFactor >= 0.98)
  assert.ok(amps < SOCKET - 1)
})
