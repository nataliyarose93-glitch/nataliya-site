import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { AT, JOINTS, PINS, WIRES, type Part, type Point } from '../../src/games/safety-spacing/circuit.ts'
import { BORDERS, rmsOf, wiresAt, type Wires } from '../../src/games/safety-spacing/wires.ts'

const reference: {
  netlist: Record<Part, [string, string]>
  moments: ({ t: number } & Wires)[]
  rms: Wires
  peak: Record<keyof Wires, [number, number]>
} = JSON.parse(readFileSync(new URL('./earth.json', import.meta.url), 'utf8'))
const NAMES = ['low', 'high', 'out'] as const

test('the wires against earth match ngspice', () => {
  for (const { t, ...volts } of reference.moments)
    for (const name of NAMES) assert.ok(Math.abs(wiresAt(t)[name] - volts[name]) < 4, `${name} at ${t}: ${wiresAt(t)[name].toFixed(1)} against ${volts[name]}`)
})

test('the page: 311 V below earth, about 400 V above it, 156 V and 324 V RMS', () => {
  const low = Math.min(...Array.from({ length: 401 }, (_, i) => wiresAt(i / 100).low))
  const high = Array.from({ length: 401 }, (_, i) => wiresAt(i / 100).high)
  assert.equal(Math.round(low), -311)
  assert.ok(Math.abs(Math.max(...high) - 400) < 6)
  assert.ok(Math.abs(Math.min(...high) - 89) < 2, String(Math.min(...high)))
  assert.equal(Math.round(rmsOf('low')), 156)
  assert.equal(Math.round(rmsOf('high')), 324)
  for (const name of ['low', 'high'] as const) assert.ok(Math.abs(rmsOf(name) - reference.rms[name]) < 3, `${name} ${reference.rms[name]}`)
})

const on = ([x, y]: Point, [[ax, ay], [bx, by]]: [Point, Point]) =>
  (bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
  x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)
const touches = (p: Point, wire: Point[]) => wire.slice(1).some((b, i) => on(p, [wire[i], b]))
const ends = (wire: Point[]) => [wire[0], wire[wire.length - 1]]
const same = (p: Point, q: Point) => p[0] === q[0] && p[1] === q[1]

/** Wires that touch at an end belong together. */
function groups() {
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
  return group
}

test('every connection in the drawing is the one simulated', () => {
  assert.deepEqual(Object.keys(PINS).sort(), Object.keys(reference.netlist).sort())
  const group = groups()
  const net = new Map<number, string>()
  for (const [part, nets] of Object.entries(reference.netlist))
    PINS[part as Part].forEach((pin, k) => {
      const at = [...new Set(WIRES.flatMap((w, i) => (touches(pin, w) ? [group[i]] : [])))]
      assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
      assert.equal(net.get(at[0]) ?? nets[k], nets[k], `${part} pin ${k}`)
      net.set(at[0], nets[k])
    })
  // Every node but earth itself, which is drawn as two symbols.
  assert.equal(new Set(net.values()).size, new Set(Object.values(reference.netlist).flat()).size - 1)
  assert.equal(net.size, new Set(net.values()).size, 'no node is drawn in two pieces')
})

test('no wires cross or meet without a dot', () => {
  const steps = WIRES.flatMap((w, i) => w.slice(1).map((b, k) => ({ i, a: w[k], b })))
  for (const p of steps)
    for (const q of steps) {
      if (p.i === q.i || p.a[0] !== p.b[0] || q.a[1] !== q.b[1]) continue
      const at: Point = [p.a[0], q.a[1]]
      if (!on(at, [p.a, p.b]) || !on(at, [q.a, q.b])) continue
      const corner = [WIRES[p.i], WIRES[q.i]].every((w) => ends(w).some((e) => same(e, at)))
      assert.ok(corner || JOINTS.some((j) => same(j, at)), `nothing at ${at}`)
    }
})

test('only the border in the middle of the transformer has no copper through it', () => {
  // The two closed boxes are copper from one end to the other.
  const copper = [...WIRES.flatMap((w) => w.slice(1).map((b, i) => [w[i][0], b[0]])), ...[AT.chop, AT.join].map((x) => [x - 15, x + 15]), ...Object.values(PINS).map((p) => p.map(([x]) => x))]
  const crossed = (x: number) => copper.some((xs) => Math.min(...xs) < x && Math.max(...xs) > x)
  for (const border of BORDERS) assert.equal(crossed(border.x), border.fault !== undefined, border.name)
})

test('left of the right border everything belongs to the mains, right of it nothing does', () => {
  const { x } = BORDERS.find((b) => !b.fault)!
  for (const [part, nets] of Object.entries(reference.netlist)) {
    const safe = nets.includes('out') || nets.includes('minus')
    assert.ok(PINS[part as Part].every((p) => (safe ? p[0] > x : p[0] < x)), part)
  }
})
