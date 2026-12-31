import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LAMP_OHMS, outputVolts, rippleAmps, rippleVolts, switchingLoss } from '../../src/games/how-smps-works/physics.ts'
import { FLOWS, JOINTS, LOOPS, PINS, WIRES } from '../../src/games/mosfet-pwm/board.ts'
import {
  AMPS, celsius, coilAmpsAt, DUTY, edges, FASTEST, FIRST, HEAT_WIDTH, isOn, KNOWN, ripple, SLOWEST, SPAN, stretches, troubleOf,
  COIL_VOLTS, CYCLE_ENERGY, heatParts, onTime, OVERLAP_ENERGY,
} from '../../src/games/mosfet-pwm/physics.ts'
import { dotted, passes, sameConnections, type Netlist } from '../drawing.ts'

type Point = {
  l: number; vin: number; duty: number; f: number; vout: number; ripple: number; loss: number
  coil_ripple: number; upper_loss: number
}
const ref: { netlist: Netlist; points: Point[]; game: Point[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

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

/* —— What the player sees —— */

for (const p of ref.game)
  test(`the screen matches ngspice: ${(p.l * 1e6).toFixed(0)} µH, ${p.f / 1e3} kHz`, () => {
    near(ripple(p.f, p.l), p.coil_ripple, 0.01, 'coil ripple')
    // 200 °C per watt, as in the game.
    const degrees = celsius(p.f, { henries: p.l, room: 0 }) - 200 * p.loss
    assert.ok(degrees > 0 && degrees < 2.5, `the game is ${degrees.toFixed(1)} °C too high`)
  })

test('the heat that grows with frequency is in the upper switch, where the sparks are drawn', () => {
  const at = (f: number) => ref.game.find((p) => p.f === f && Math.abs(p.l - FIRST.henries) < 1e-9)!
  const [slow, fast] = [at(250e3), at(1e6)]
  assert.ok((fast.upper_loss - slow.upper_loss) / (fast.loss - slow.loss) > 0.9)
})

test('the drawn current rises while the upper switch is on, falls while it is off, and averages the load current', () => {
  for (const f of [SLOWEST, KNOWN.f, FASTEST]) {
    const parts = stretches(f)
    assert.ok(Math.abs(parts.reduce((sum, p) => sum + p.to - p.from, 0) - SPAN) < 1e-12)
    for (const { from, to, on } of parts) {
      if (to - from < 1e-9) continue
      const [a, b] = [0.25, 0.75].map((k) => from + (to - from) * k)
      assert.equal(isOn(a, f), on)
      assert.equal(coilAmpsAt(b, f, FIRST.henries) > coilAmpsAt(a, f, FIRST.henries), on)
    }
    const y = Array.from({ length: 10000 }, (_, i) => coilAmpsAt((i + 0.5) / 10000 / f, f, FIRST.henries))
    near(y.reduce((a, b) => a + b, 0) / y.length, AMPS, 1e-3, 'average')
    near(Math.max(...y) - Math.min(...y), ripple(f, FIRST.henries), 1e-2, 'height')
  }
  assert.ok(edges(FASTEST).length > 6 * edges(SLOWEST).length)
  assert.equal(DUTY, 5 / 12)
})

test('the capacitor takes the ripple, so the lamp is drawn with a steady current', () => {
  for (const p of ref.game) assert.ok(p.ripple / LAMP_OHMS < 0.025 * AMPS, `${p.l} H, ${p.f} Hz: ${p.ripple / LAMP_OHMS} A`)
})

test('the heat spikes never run into each other, so twice as many are twice the area', () => {
  for (let f = SLOWEST; f <= FASTEST; f *= 1.05) {
    const at = edges(f)
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > HEAT_WIDTH, `${f}`)
  }
})

/* —— The tasks —— */

const settings = Array.from({ length: 121 }, (_, i) => SLOWEST * (FASTEST / SLOWEST) ** (i / 120))

test('the slider task can be solved, and parking the slider anywhere does not', () => {
  const share = settings.filter((f) => !troubleOf(f, FIRST)).length / settings.length
  assert.ok(share > 0.05 && share < 0.25, `${share}`)
  assert.equal(troubleOf(KNOWN.f, KNOWN), undefined)
  assert.equal(troubleOf(SLOWEST, FIRST), 'ripple')
  assert.equal(troubleOf(FASTEST, FIRST), 'hot')
})

test('the formulas explained to the player give what the screen shows', () => {
  assert.equal(COIL_VOLTS, 7)
  assert.equal((OVERLAP_ENERGY * 1e6).toFixed(3), '0.084')
  assert.equal((CYCLE_ENERGY * 1e6).toFixed(3), '0.124')
  for (const f of settings) {
    near((7 * onTime(f)) / FIRST.henries, ripple(f, FIRST.henries), 1e-9, 'climb')
    if (troubleOf(f, FIRST)) continue
    // The last step adds two whole numbers of mW and turns every 10 of them into 2 °C.
    const { part, hold } = heatParts(f)
    assert.ok(hold === 33 || hold === 34, `${hold}`)
    assert.ok(Math.abs(FIRST.room + 0.2 * (part + hold) - celsius(f, FIRST)) < 0.2, `${f}`)
  }
})

test('the worked example on the page adds up to what the game shows', () => {
  const { f, room } = KNOWN
  assert.equal(f, 550e3)
  const parts = [1 ** 2 * 0.03, 0.5 * 12 * 1 * 14e-9 * f, 0.04e-6 * f]
  assert.deepEqual(parts.map((w) => w.toFixed(2)), ['0.03', '0.05', '0.02'])
  assert.equal(parts.reduce((a, b) => a + b).toFixed(2), '0.10')
  assert.equal(room + 200 * 0.1, 60)
  assert.equal(celsius(f, KNOWN).toFixed(0), '60')
  // The slowest and the fastest speed.
  const on = (0.5 * 12) / 7
  assert.deepEqual([on, (on / 5) * 12, 1000 / ((on / 5) * 12)].map((v) => Number(v.toPrecision(3))), [0.857, 2.06, 486])
  assert.equal(ripple(f, FIRST.henries).toFixed(2), '0.44')
  const fastest = (((65 - 40) / 200) * 1e3 - 33) / 0.124
  assert.equal(Number(fastest.toPrecision(2)), 740)
  assert.equal(troubleOf(490e3, FIRST), undefined)
  assert.equal(troubleOf(740e3, FIRST), undefined)
  assert.equal(troubleOf(480e3, FIRST), 'ripple')
  assert.equal(troubleOf(770e3, FIRST), 'hot')
  // Half as much resistance again, and twice the frequency.
  assert.equal((celsius(f, KNOWN) + 200 * 0.5 * parts[0]).toFixed(0), '63')
  assert.equal(celsius(2 * f, KNOWN).toFixed(0), '74')
})

/* —— The drawing —— */

test('every connection in the circuit is the one simulated', () => {
  sameConnections(PINS, WIRES, ref.netlist)
  dotted(WIRES, JOINTS)
})

test('the current drawn passes the conducting switch and not the other', () => {
  const through = (path: (typeof LOOPS)['on']) => passes(path, PINS, WIRES)
  assert.deepEqual(through(LOOPS.on), ['battery', 'coil', 'load', 'upper'])
  assert.deepEqual(through(LOOPS.off), ['coil', 'load', 'lower'])
  assert.deepEqual(through(FLOWS.on), ['battery', 'coil', 'upper'])
  assert.deepEqual(through(FLOWS.off), ['coil', 'lower'])
  assert.deepEqual(through(FLOWS.capacitor), ['capacitor'])
  assert.deepEqual(through(FLOWS.load), ['load'])
})
