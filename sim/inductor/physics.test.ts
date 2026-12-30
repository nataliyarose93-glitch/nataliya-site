import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { coilAmps, FULL_AMPS, resultOf, type Place, type Result, type Valve } from '../../src/games/inductor/physics.ts'

type Spot = { name: string; supply_amps: number; lowest_volts: number; amps_left: number }
type Chop = { l: number; duty: number; t: number[]; i: number[] }
const ref: { places: Spot[]; chops: Chop[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const simulated = (p: Spot): Result =>
  p.supply_amps > 20 ? 'short' : p.lowest_volts < -100 ? 'spark' : p.amps_left > FULL_AMPS * 0.9 ? 'stuck' : 'round'

for (const p of ref.places)
  test(`valve at "${p.name}" ends as in ngspice`, () => {
    const [place, way] = p.name.split(' ')
    const valve: Valve | undefined = p.name === 'none' ? undefined : { place: place as Place, up: way === 'up' }
    assert.equal(resultOf(valve), simulated(p))
  })

for (const c of ref.chops)
  test(`coil current matches ngspice: ${Math.round(c.l * 1e6)} µH, duty ${c.duty}`, () => {
    const dt = 0.25e-6
    let amps = 0
    let k = 0
    c.t.forEach((t, n) => {
      for (; k * dt < t - dt / 2; k++) amps = coilAmps(amps, c.l, (k % 200) / 200 < c.duty - 1e-9, dt)
      assert.ok(Math.abs(amps - c.i[n]) < 0.06, `${t} s: got ${amps}, ngspice ${c.i[n]}`)
    })
  })
