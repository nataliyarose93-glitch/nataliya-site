import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  BUSY, capacitorAmps, FARADS, FIRST, KNOWN, NEW_SITES, REBOOT, settled, START, stretchAt, stretches, troubleOf, voltsAfter, voltsAt,
  type Site,
} from '../../src/games/capacitor/physics.ts'

type Run = { c: number; amps: number; off: number; t: number[]; v: number[]; i: number[]; low: number; high: number }
const ref: { runs: Run[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const near = (got: number, want: number, off: number, what: string) =>
  assert.ok(Math.abs(got - want) <= off, `${what}: got ${got}, ngspice ${want}`)

for (const r of ref.runs)
  test(`matches ngspice: ${Math.round(r.c * 1e6)} µF, ${r.amps} A, ${r.off * 1e3} ms`, () => {
    const site: Site = { amps: r.amps, off: r.off, box: 1 }
    const { low, high } = settled(r.c, site)
    near(low, r.low, 0.01, 'lowest')
    near(high, r.high, 0.01, 'highest')
    const all = stretches(r.c, site, 2 * (0.1 + r.off))
    r.t.forEach((t, n) => {
      const v = voltsAt(t, r.c, site, all)
      near(v, r.v[n], 0.02, `voltage at ${t} s`)
      near(capacitorAmps(v, r.amps, stretchAt(t, all).on), r.i[n], 0.003, `current at ${t} s`)
    })
  })

test('a capacitor that runs empty stays at 0 V, and starts the next stretch from there', () => {
  const { low, high } = settled(FARADS[0], FIRST)
  assert.equal(low, 0)
  assert.equal(voltsAfter(high, FARADS[0], FIRST.amps, false, FIRST.off), 0)
  assert.equal(capacitorAmps(0, FIRST.amps, false), 0)
})

test('the two guesses of round 1: twice the capacitor lasts twice as long, at the same current', () => {
  const lasts = (c: number) => ((settled(c, FIRST).high - REBOOT) * c) / FIRST.amps
  assert.ok(Math.abs(lasts(2 * START) / lasts(START) - 2) < 0.01)
  assert.equal(capacitorAmps(5, FIRST.amps, false), capacitorAmps(4, FIRST.amps, false))
})

/* —— The tasks —— */

const sizes = Array.from({ length: 121 }, (_, i) => FARADS[0] * (FARADS[1] / FARADS[0]) ** (i / 120))

test('every task can be solved, and parking the slider anywhere does not', () => {
  for (const site of [FIRST, BUSY, ...NEW_SITES.flat()]) {
    const share = sizes.filter((c) => !troubleOf(c, site)).length / sizes.length
    assert.ok(share > 0.08 && share < 0.2, `${site.amps} A, ${site.off} s: ${share}`)
    assert.equal(troubleOf(FARADS[0], site), 'reboot')
    assert.equal(troubleOf(FARADS[1], site), 'big')
    assert.ok(sizes.some((c) => troubleOf(c, site) === 'tight'))
  }
})

test('each new task follows from the last: scale the capacitor with the load or with the outage', () => {
  assert.equal(troubleOf(KNOWN.farads, KNOWN), undefined)
  for (const site of [BUSY, ...NEW_SITES.flat()]) {
    assert.notEqual(troubleOf(KNOWN.farads, site), undefined, 'the old capacitor no longer works')
    assert.equal(troubleOf(((KNOWN.farads * site.off) / KNOWN.off) * (site.amps / KNOWN.amps), site), undefined)
  }
})

test('the worked example on the page: the formula, what is left, and with 20 % less capacitance', () => {
  for (const [farads, drop, left] of [[2200e-6, 1.4, 4.2], [0.8 * 2200e-6, 1.7, 3.9]]) {
    const { low, high } = settled(farads, FIRST)
    assert.equal(high.toFixed(1), '5.6')
    assert.equal(((FIRST.amps * FIRST.off) / farads).toFixed(1), drop.toFixed(1))
    assert.equal((high - low).toFixed(1), drop.toFixed(1))
    assert.equal(low.toFixed(1), left.toFixed(1))
  }
})
