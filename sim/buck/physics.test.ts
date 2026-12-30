import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ARMS, JOINTS, PINS, RETURN, WIRES, type Point } from '../../src/games/buck/board.ts'
import {
  coilAmps, flowOf, outputVolts, resultOf, type Layout, type Part, type Result, type Spot,
} from '../../src/games/buck/physics.ts'

type Arms = Record<Spot, number>
type Arrangement = {
  parts: Part[]; turned: boolean; volts: number; battery_amps: number; spike: number
  netlist: [string, string, string][]; on: Arms; off: Arms
}
type Run = { kind: 'buck' | 'boost' | 'inverting'; vin: number; duty: number; volts: number; coil: number; lowest: number }
const ref: { arrangements: Arrangement[]; points: Run[] } = JSON.parse(
  readFileSync(new URL('./reference.json', import.meta.url), 'utf8'),
)

const SPOTS: Spot[] = ['in', 'out', 'low']
const layoutOf = ({ parts }: Arrangement) => ({ in: parts[0], out: parts[1], low: parts[2] }) as Layout

const simulated = (a: Arrangement): Result =>
  a.battery_amps > 50 ? 'short'
  : Math.abs(a.volts) < 0.01 ? 'dead'
  : a.spike > 200 ? 'spark'
  : a.volts < 0 ? 'inverting'
  : a.volts > 12 ? 'boost'
  : 'buck'

for (const a of ref.arrangements) {
  const name = `${a.parts.join(', ')}${a.turned ? ', valve turned' : ''}`
  test(`${name} ends as in ngspice`, () => assert.equal(resultOf(layoutOf(a), a.turned), simulated(a)))

  // The game never offers the turned valve in the other arrangements.
  if (!a.turned || a.parts[2] === 'coil')
    test(`${name}: the current drawn is the current in ngspice`, () => {
      const flow = flowOf(layoutOf(a), a.turned)
      const result = resultOf(layoutOf(a), a.turned)
      const sign = (amps: number) => (Math.abs(amps) < 0.05 ? undefined : Math.sign(amps))
      for (const s of SPOTS) {
        // A trickle joins the short circuit from the load side. It is not drawn.
        if (result === 'short' && s === 'out') continue
        assert.equal(flow.on[s], sign(a.on[s]), `${s}, switch on`)
        if (result !== 'short' && result !== 'spark') assert.equal(flow.off[s], sign(a.off[s]), `${s}, switch off`)
      }
    })
}

for (const p of ref.points)
  test(`${p.kind} from ${p.vin} V at duty ${p.duty} matches ngspice`, () => {
    assert.ok(p.lowest > 0, 'coil current never stops')
    const volts = outputVolts(p.kind, p.vin, p.duty)
    assert.ok(Math.abs(volts - p.volts) < 0.12 + 0.005 * Math.abs(p.volts), `got ${volts} V, ngspice ${p.volts} V`)
    const amps = coilAmps(p.kind, p.vin, p.duty)
    assert.ok(Math.abs(amps - p.coil) < 0.02 + 0.01 * p.coil, `got ${amps} A, ngspice ${p.coil} A`)
  })

/* —— The drawing —— */

const on = ([x, y]: Point, [[ax, ay], [bx, by]]: [Point, Point]) =>
  (bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
  x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)
const touches = (p: Point, wire: Point[]) => wire.slice(1).some((b, i) => on(p, [wire[i], b]))
const ends = (wire: Point[]) => [wire[0], wire[wire.length - 1]]

/** Wires that touch at an end belong together. */
function groups() {
  const group = WIRES.map((_, i) => i)
  for (let i = 0; i < WIRES.length; i++)
    for (let j = 0; j < WIRES.length; j++)
      if (ends(WIRES[i]).some((p) => touches(p, WIRES[j]))) {
        const [from, to] = [group[i], group[j]]
        group.forEach((g, k) => {
          if (g === from) group[k] = to
        })
      }
  return (p: Point) => new Set(WIRES.flatMap((w, i) => (touches(p, w) ? [group[i]] : [])))
}

for (const a of ref.arrangements)
  test(`every connection on the board is the one simulated: ${a.parts.join(', ')}${a.turned ? ', valve turned' : ''}`, () => {
    const groupAt = groups()
    const net = new Map<number, string>()
    a.netlist.forEach(([part, from, to]) => {
      const spot = SPOTS[a.parts.indexOf(part as Part)] ?? part
      const pins = PINS[spot as keyof typeof PINS]
      const nets = part === 'valve' && a.turned ? [to, from] : [from, to]
      pins.forEach((pin, k) => {
        const at = [...groupAt(pin)]
        assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
        assert.equal(net.get(at[0]) ?? nets[k], nets[k], `${part} pin ${k}`)
        net.set(at[0], nets[k])
      })
    })
    assert.equal(net.size, 4)
    assert.equal(new Set(net.values()).size, 4, 'no two nodes are joined')
  })

test('the moving current follows the wires and has a dot at every joint', () => {
  const steps = (path: Point[]) => path.slice(1).map((b, i): [Point, Point] => [path[i], b])
  const drawn = [...WIRES.flatMap(steps), ...Object.values(PINS)]
  for (const [a, b] of [...Object.values(ARMS), RETURN].flatMap(steps)) {
    const [dx, dy] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]
    for (let p: Point = [...a]; p[0] !== b[0] || p[1] !== b[1]; p = [p[0] + dx, p[1] + dy])
      assert.ok(drawn.some((s) => on(p, s)), `nothing drawn at ${p}`)
  }
  for (const wire of WIRES)
    for (const p of ends(wire)) {
      const middle = WIRES.some((w) => w !== wire && touches(p, w) && !ends(w).some(([x, y]) => x === p[0] && y === p[1]))
      if (middle) assert.ok(JOINTS.some(([x, y]) => x === p[0] && y === p[1]), `no dot at ${p}`)
    }
})
