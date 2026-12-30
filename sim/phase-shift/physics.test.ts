import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { laggingLeft, laggingRest, leadingLeft, settle, shiftFor } from '../../src/games/phase-shift/physics.ts'

type Point = {
  shift: number
  load: number
  vbus: number
  dead: number
  volts: number
  amps_lead: number
  amps_lag: number
  lead_left: number
  lag_left: number
}
const ref: Point[] = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))
const name = (p: Point) => `${Math.round(p.shift * 180)}°, load ${p.load}, ${p.vbus} V, ${Math.round(p.dead * 1e9)} ns`

for (const p of ref) {
  test(`matches ngspice: ${name(p)}`, () => {
    const s = settle(p.shift, p.load, p.vbus)
    // The game ignores what a long dead time takes from the output; at light load that is up to 1.7 V.
    assert.ok(Math.abs(s.volts - p.volts) < (p.dead > 200e-9 ? 1.7 : 1), `output ${s.volts}, ngspice ${p.volts}`)
    assert.ok(Math.abs(s.leading / p.amps_lead - 1) < 0.125, `leading ${s.leading}, ngspice ${p.amps_lead}`)
    assert.ok(Math.abs(s.lagging / p.amps_lag - 1) < 0.16, `lagging ${s.lagging}, ngspice ${p.amps_lag}`)

    const lead = leadingLeft(p.dead, s.leading, p.vbus)
    assert.ok(Math.abs(lead - p.lead_left) < 62, `leading leg keeps ${lead} V, ngspice ${p.lead_left}`)
    if (lead === 0) assert.ok(p.lead_left < 10, `leading leg down in the game, ngspice ${p.lead_left} V`)

    // What the game accepts is soft in ngspice too, and it never promises more than ngspice does.
    const rest = laggingRest(s.lagging, p.vbus)
    if (rest && p.dead > rest.from && p.dead < rest.to) assert.ok(p.lag_left < 2, `accepted, but ngspice keeps ${p.lag_left} V`)
    assert.ok(laggingLeft(p.dead, s.lagging, p.vbus) > p.lag_left - 6, `lagging leg, ngspice ${p.lag_left} V`)
  })
}

test('at a fifth of full load no dead time brings the lagging leg down', () => {
  const s = settle(shiftFor(48, 0.2, 400), 0.2, 400)
  assert.equal(laggingRest(s.lagging, 400), undefined)
  const best = Math.min(...ref.filter((p) => p.load === 0.2).map((p) => p.lag_left))
  assert.ok(best > 100, `ngspice gets down to ${best} V`)
})
