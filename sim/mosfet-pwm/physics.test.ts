import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LAMP_OHMS, outputVolts, rippleAmps, rippleVolts, switchingLoss } from '../../src/games/how-smps-works/physics.ts'
import { FLOWS, JOINTS, LOOPS, PINS, WIRES, type Point as Place } from '../../src/games/mosfet-pwm/board.ts'
import {
  AMPS, celsius, coilAmpsAt, DUTY, edges, FASTEST, FIRST, HEAT_WIDTH, isOn, KNOWN, NEW_SITES, ripple, SLOWEST, SMALLER, SPAN,
  stretches, troubleOf, type Site,
} from '../../src/games/mosfet-pwm/physics.ts'

type Point = {
  l: number; vin: number; duty: number; f: number; vout: number; ripple: number; loss: number
  coil_ripple: number; upper_loss: number
}
const ref: { netlist: [keyof typeof PINS, string, string][]; points: Point[]; game: Point[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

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
const share = (site: Site) => settings.filter((f) => !troubleOf(f, site)).length / settings.length

test('every task can be solved, and parking the slider anywhere does not', () => {
  assert.equal(troubleOf(KNOWN.f, KNOWN), undefined)
  for (const site of [FIRST, SMALLER, ...NEW_SITES.flat()]) {
    assert.ok(share(site) > 0.05 && share(site) < 0.25, `${site.henries}: ${share(site)}`)
    assert.equal(troubleOf(SLOWEST, site), 'ripple')
    assert.equal(troubleOf(FASTEST, site), 'hot')
  }
})

test('round 3 follows from what round 2 taught: scale the known speed with the coil', () => {
  for (const site of NEW_SITES.flat()) {
    assert.notEqual(troubleOf(KNOWN.f, site), undefined, 'the old speed no longer works')
    assert.equal(troubleOf((KNOWN.f * KNOWN.henries) / site.henries, site), undefined)
  }
})

/* —— The drawing —— */

const on = ([x, y]: Place, [[ax, ay], [bx, by]]: [Place, Place]) =>
  (bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
  x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)
const steps = (path: Place[]) => path.slice(1).map((b, i): [Place, Place] => [path[i], b])
const touches = (p: Place, wire: Place[]) => steps(wire).some((s) => on(p, s))
const ends = (wire: Place[]) => [wire[0], wire[wire.length - 1]]

test('every connection in the circuit is the one simulated', () => {
  const group = WIRES.map((_, i) => i)
  WIRES.forEach((a, i) =>
    WIRES.forEach((b, j) => {
      if (!ends(a).some((p) => touches(p, b))) return
      const [from, to] = [group[i], group[j]]
      group.forEach((g, k) => {
        if (g === from) group[k] = to
      })
    }),
  )
  const net = new Map<number, string>()
  assert.equal(ref.netlist.length, Object.keys(PINS).length)
  for (const [part, ...nets] of ref.netlist)
    PINS[part].forEach((pin, k) => {
      const at = [...new Set(WIRES.flatMap((w, i) => (touches(pin, w) ? [group[i]] : [])))]
      assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
      assert.equal(net.get(at[0]) ?? nets[k], nets[k], `${part} pin ${k}`)
      net.set(at[0], nets[k])
    })
  assert.equal(net.size, 4)
  assert.equal(new Set(net.values()).size, 4, 'no two nodes are joined')
})

test('the current drawn passes the conducting switch and not the other, and joints have a dot', () => {
  const middle = (part: keyof typeof PINS): Place => {
    const [[ax, ay], [bx, by]] = PINS[part]
    return [(ax + bx) / 2, (ay + by) / 2]
  }
  const passes = (loop: Place[]) => ref.netlist.map(([p]) => p).filter((p) => touches(middle(p), loop)).sort()
  assert.deepEqual(passes(LOOPS.on), ['battery', 'coil', 'load', 'upper'])
  assert.deepEqual(passes(LOOPS.off), ['coil', 'load', 'lower'])
  assert.deepEqual(passes(FLOWS.on), ['battery', 'coil', 'upper'])
  assert.deepEqual(passes(FLOWS.off), ['coil', 'lower'])
  assert.deepEqual(passes(FLOWS.capacitor), ['capacitor'])
  assert.deepEqual(passes(FLOWS.load), ['load'])
  const drawn = [...WIRES.flatMap(steps), ...Object.values(PINS)]
  for (const [a, b] of [...Object.values(LOOPS), ...Object.values(FLOWS)].flatMap(steps)) {
    const [dx, dy] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]
    for (let p: Place = [...a]; p[0] !== b[0] || p[1] !== b[1]; p = [p[0] + dx, p[1] + dy])
      assert.ok(drawn.some((s) => on(p, s)), `nothing drawn at ${p}`)
  }
  for (const wire of WIRES)
    for (const p of ends(wire))
      if (WIRES.some((w) => w !== wire && touches(p, w) && !ends(w).some((q) => q.join() === p.join())))
        assert.ok(JOINTS.some((q) => q.join() === p.join()), `no dot at ${p}`)
})
