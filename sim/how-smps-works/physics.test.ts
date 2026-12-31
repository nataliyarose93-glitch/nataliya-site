import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BOARD, JOINTS, LINEAR_BOARD, LINEAR_LOOP, LINEAR_PINS, LINEAR_WIRES, LOOPS, PINS, WIRES } from '../../src/games/how-smps-works/board.ts'
import {
  batteryAt, BLIND_LAMPS, celsius, CLOSE, edges, F, HALF, lampAmps, NEW_BATTERIES, newWatts, NEXT_LAMP, oldWatts, POP_AT, RATED,
  SPAN, SPIKE, stretches, SUPPLY, troubleOf,
} from '../../src/games/how-smps-works/level.ts'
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
import { dotted, passes, sameConnections, type Netlist } from '../drawing.ts'

type Point = {
  vin: number; duty: number; f: number; vout: number; ripple: number; loss: number; coil_mean: number; on_share: number
  node_on: number; node_off: number; heat_on: number; heat_off: number
}
type Linear = { vin: number; volts: number; vout: number; loss: number }
const ref: { l: number; c: number; r: number; points: Point[]; linear: Linear[]; netlist: Netlist; linear_netlist: Netlist } = JSON.parse(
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

for (const p of ref.linear)
  test(`the linear supply matches ngspice at ${p.vin} V`, () => {
    near(oldWatts(p.vin), p.loss, 0.01, 'heat')
    near(RATED, p.vout, 0.001, 'output')
  })

/* —— What the player sees —— */

const drawn = ref.points.filter((p) => p.f === F)

test('the pulses, the lamp line and the current are drawn as ngspice has them', () => {
  assert.ok(drawn.length > 10)
  for (const p of drawn) {
    const parts = stretches(p.duty)
    const on = parts.filter((s) => s.on).reduce((sum, s) => sum + s.to - s.from, 0)
    assert.ok(Math.abs(parts.reduce((sum, s) => sum + s.to - s.from, 0) - SPAN) < 1e-12)
    assert.ok(Math.abs(on / SPAN - p.on_share) < 0.005, `on for ${on / SPAN}, ngspice ${p.on_share}`)
    assert.ok(Math.abs(p.node_on - p.vin) < 0.1 && Math.abs(p.node_off) < 0.1, 'battery voltage or nothing behind the switch')
    near(lampAmps(outputVolts(p.vin, p.duty)), p.coil_mean, 0.02, 'average current in the coil')
    assert.ok(p.ripple < 0.05, 'the lamp voltage is a straight line on this scale')
  }
})

test('what is too much while the switch is on is as large as what is missing while it is off', () => {
  for (const p of drawn) {
    const above = (p.vin - p.vout) * p.on_share
    const missing = p.vout * (1 - p.on_share)
    assert.ok(Math.abs(above / missing - 1) < 0.06, `${p.vin} V, ${p.duty}: ${above} and ${missing}`)
  }
})

test('the switch is hot only at the change-overs, and the spikes hold no more heat than there is', () => {
  for (const p of drawn) {
    assert.ok(p.heat_on < 0.16 && p.heat_off < 0.001, `${p.heat_on} W on, ${p.heat_off} W off`)
    if (Math.abs(outputVolts(p.vin, p.duty) - RATED) > 0.01) continue
    const spikes = (edges(p.duty).length * p.vin * lampAmps(RATED) * SPIKE) / 2 / SPAN
    assert.ok(spikes < newWatts(p.vin, p.duty), `${spikes} W`)
    assert.ok(newWatts(p.vin, p.duty) < oldWatts(p.vin) / 20, 'far below the linear supply')
  }
})

test('both ends of the slider draw one stretch without a change-over', () => {
  assert.deepEqual(stretches(0), [{ from: 0, to: SPAN, on: false }])
  assert.deepEqual(stretches(1), [{ from: 0, to: SPAN, on: true }])
  assert.deepEqual([edges(0), edges(1)], [[], []])
})

/* —— The tasks —— */

const settings = Array.from({ length: 101 }, (_, i) => i)
const good = (vin: number, rated: number) => settings.filter((d) => !troubleOf(outputVolts(vin, d / 100), rated)).length

test('every task can be solved, and few settings do it', () => {
  assert.equal(outputVolts(SUPPLY, HALF.duty / 100), HALF.rated)
  for (const [vin, rated] of [...BLIND_LAMPS.map((v) => [SUPPLY, v]), ...NEW_BATTERIES.map((v) => [v, RATED])])
    assert.ok(good(vin, rated) >= 5 && good(vin, rated) <= 9, `${vin} V, ${rated} V lamp: ${good(vin, rated)} settings`)
})

test('a setting that was right before is wrong for the next lamp and battery', () => {
  for (const rated of BLIND_LAMPS)
    for (const before of [HALF.rated, NEXT_LAMP, ...BLIND_LAMPS.filter((v) => v !== rated)])
      assert.notEqual(troubleOf(before, rated), undefined, `${before} V on the ${rated} V lamp`)
  for (const vin of NEW_BATTERIES) assert.notEqual(troubleOf(outputVolts(vin, RATED / SUPPLY), RATED), undefined)
})

test('no fixed setting keeps the lamp lit while the battery moves, and most burn it', () => {
  const times = Array.from({ length: 165 }, (_, i) => i / 10)
  for (const d of settings) {
    const volts = times.map((t) => outputVolts(batteryAt(t), d / 100))
    const lit = volts.filter((v) => Math.abs(v - RATED) <= CLOSE).length / times.length
    assert.ok(lit < 0.45, `${d} % is right ${lit} of the time`)
    if (d >= 45) assert.ok(Math.max(...volts) > RATED * POP_AT)
  }
})

test('only the egg on the old supply cooks', () => {
  assert.ok(celsius(oldWatts(SUPPLY)) > 75)
  for (const vin of [SUPPLY, ...NEW_BATTERIES]) assert.ok(celsius(newWatts(vin, RATED / vin)) < 30)
})

test('the worked examples on the page: the duty for 5 V, the yellow areas, and the heat of both supplies', () => {
  assert.equal(((RATED / SUPPLY) * 100).toFixed(0), '42')
  assert.deepEqual([(7 * 0.42).toFixed(1), (5 * 0.58).toFixed(1)], ['2.9', '2.9'])
  assert.equal(outputVolts(SUPPLY, 0.42).toFixed(1), '5.0')
  assert.deepEqual([RATED - CLOSE, RATED + CLOSE], [4.5, 5.5])
  const real = drawn.find((p) => p.vin === SUPPLY && Math.abs(p.duty - RATED / SUPPLY) < 1e-9)!
  assert.equal((RATED - real.vout).toFixed(2), '0.03')
  assert.equal(((RATED / 15) * 100).toFixed(0), '33')
  assert.deepEqual([lampAmps(RATED), oldWatts(SUPPLY), celsius(oldWatts(SUPPLY))], [1, 7, 81])
  assert.equal(newWatts(SUPPLY, RATED / SUPPLY).toFixed(2), '0.06')
  assert.ok(celsius(newWatts(SUPPLY, RATED / SUPPLY)) < celsius(0) + 1)
})

/* —— The drawings —— */

test('every connection in both circuits is the one simulated', () => {
  sameConnections(PINS, WIRES, ref.netlist)
  dotted(WIRES, JOINTS)
  sameConnections(LINEAR_PINS, LINEAR_WIRES, ref.linear_netlist)
  dotted(LINEAR_WIRES, [])
})

test('the current drawn passes the parts that carry it, inside the picture', () => {
  assert.deepEqual(passes(LOOPS.on, PINS, WIRES), ['battery', 'coil', 'load', 'upper'])
  assert.deepEqual(passes(LOOPS.off, PINS, WIRES), ['coil', 'load', 'lower'])
  assert.deepEqual(passes(LINEAR_LOOP, LINEAR_PINS, LINEAR_WIRES), ['battery', 'load', 'pass'])
  for (const [board, wires] of [[BOARD, WIRES], [LINEAR_BOARD, LINEAR_WIRES]] as const)
    for (const [x, y] of wires.flat()) assert.ok(x > 0 && x < board.width && y > 0 && y < board.height)
})
