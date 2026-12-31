import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  ampsAt, BAND, coilAmps, COILS, FIRST, FULL_AMPS, KNOWN, NEW_BEATS, OHMS, resultOf, settled, stretches, SUPPLY, switchVolts, troubleOf, VALVE,
  type Beat, type Place, type Result, type Valve,
} from '../../src/games/inductor/physics.ts'

type Spot = { name: string; switch_volts: number; supply_amps: number; lowest_volts: number; amps_left: number }
type Chop = { l: number; duty: number; t: number[]; i: number[] }
type Run = { l: number; half: number; t: number[]; i: number[] }
const ref: { places: Spot[]; chops: Chop[]; beats: Run[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const simulated = (p: Spot): Result =>
  p.supply_amps > 20 ? 'short' : p.lowest_volts < -100 ? 'spark' : p.amps_left > FULL_AMPS * 0.9 ? 'stuck' : 'round'

for (const p of ref.places)
  test(`valve at "${p.name}" ends as in ngspice`, () => {
    const [place, way] = p.name.split(' ')
    const valve: Valve | undefined = p.name === 'none' ? undefined : { place: place as Place, up: way === 'up' }
    const result = resultOf(valve)
    assert.equal(result, simulated(p))
    // 10 µs after the switch opened. The spike has no number in the game, and a short has no waveform.
    if (result === 'round' || result === 'stuck')
      assert.ok(Math.abs(switchVolts(false, 1, result) - p.switch_volts) < 0.15, `${p.switch_volts} V`)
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

const beatOf = (half: number): Beat => ({ on: half, off: half, by: 6 * half })
for (const b of ref.beats)
  test(`the waveform on screen matches ngspice: ${Math.round(b.l * 1e6)} µH, ${Math.round(b.half * 1e6)} µs`, () => {
    const all = stretches(b.l, beatOf(b.half), 12 * b.half)
    b.t.forEach((t, n) => assert.ok(Math.abs(ampsAt(Math.min(t, 12 * b.half), b.l, all) - b.i[n]) < 0.05, `${t} s: ngspice ${b.i[n]}`))
  })

test('the steady swing is where a long run ends', () => {
  for (const henries of [150e-6, 520e-6, 3e-3]) {
    const all = stretches(henries, FIRST, 40e-3)
    const { low, high } = settled(henries, FIRST)
    assert.ok(Math.abs(all.at(-2)!.start - low) < 1e-6 && Math.abs(all.at(-1)!.start - high) < 1e-6)
  }
})

/* —— The tasks —— */

const coils = Array.from({ length: 121 }, (_, i) => COILS[0] * (COILS[1] / COILS[0]) ** (i / 120))

test('every task can be solved, and parking the slider anywhere does not', () => {
  for (const beat of [FIRST, ...NEW_BEATS.flat()]) {
    const share = coils.filter((h) => !troubleOf(h, beat)).length / coils.length
    assert.ok(share > 0.08 && share < 0.25, `${beat.on}: ${share}`)
    assert.equal(troubleOf(COILS[0], beat), 'wavy')
    assert.equal(troubleOf(COILS[1], beat), 'slow')
  }
})

test('round 3 follows from round 2: scale the known coil with the time', () => {
  assert.equal(troubleOf(KNOWN.henries, KNOWN.beat), undefined)
  for (const beat of NEW_BEATS.flat()) {
    assert.notEqual(troubleOf(KNOWN.henries, beat), undefined, 'the old coil no longer works')
    assert.equal(troubleOf((KNOWN.henries * beat.on) / KNOWN.beat.on, beat), undefined)
  }
})

test('twice the coil makes the current climb about half as high, as the guess in round 2 says', () => {
  const swing = (h: number) => settled(h, FIRST).high - settled(h, FIRST).low
  for (const h of [220e-6, 400e-6, 800e-6]) assert.ok(swing(2 * h) / swing(h) > 0.45 && swing(2 * h) / swing(h) < 0.65)
})

test('a settled current in the band never leaves it', () => {
  for (const h of coils) {
    if (troubleOf(h, FIRST)) continue
    const all = stretches(h, FIRST, 40 * FIRST.on)
    for (let t = FIRST.by; t < 40 * FIRST.on; t += 1e-6) {
      const a = ampsAt(t, h, all)
      assert.ok(a >= BAND[0] - 1e-6 && a <= BAND[1] + 1e-6, `${h}: ${a} A at ${t}`)
    }
  }
})

test('the worked example on the page: the formula, the highest current, and with 20 % less or more inductance', () => {
  const { henries, beat } = KNOWN
  const { low, high } = settled(henries, beat)
  const mean = (low + high) / 2
  assert.equal(mean.toFixed(2), '1.44')
  assert.equal((mean * OHMS).toFixed(1), '5.8')
  assert.ok(Math.abs(mean * OHMS - (SUPPLY * beat.on - VALVE * beat.off) / (beat.on + beat.off)) < 0.01)
  assert.equal((((SUPPLY - mean * OHMS) * beat.on) / henries).toFixed(1), '0.6')
  assert.equal((high - low).toFixed(1), '0.6')
  assert.equal(high.toFixed(1), '1.7')
  assert.equal(settled(0.8 * henries, beat).high.toFixed(1), '1.8')
  assert.equal(troubleOf(1.2 * henries, beat), undefined)
})
