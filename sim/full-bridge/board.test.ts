import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { board, dotWidth, type Arm, type Part, type Place } from '../../src/games/full-bridge/board.ts'

/** The netlist that `sim/bridge/run.py` simulates and checks against its own deck. */
const { netlist }: { netlist: [Part, string, string][] } = JSON.parse(
  readFileSync(new URL('../bridge/reference.json', import.meta.url), 'utf8'),
)

const on = ([x, y]: Place, [[ax, ay], [bx, by]]: [Place, Place]) =>
  (bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
  x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)
const steps = (path: Place[]) => path.slice(1).map((b, i): [Place, Place] => [path[i], b])
const touches = (p: Place, wire: Place[]) => steps(wire).some((s) => on(p, s))
const ends = (wire: Place[]) => [wire[0], wire[wire.length - 1]]
const same = (a: Place, b: Place) => a[0] === b[0] && a[1] === b[1]
const middle = ([[ax, ay], [bx, by]]: [Place, Place]): Place => [(ax + bx) / 2, (ay + by) / 2]

for (const room of [0, 90]) {
  const b = board(room)
  const parts = Object.keys(b.pins) as Part[]

  /** The net at every wire, found by joining wires where an end touches another one. */
  const group = b.wires.map((_, i) => i)
  b.wires.forEach((wire, i) =>
    b.wires.forEach((other, j) => {
      if (!ends(wire).some((p) => touches(p, other))) return
      const [from, to] = [group[i], group[j]]
      group.forEach((g, k) => {
        if (g === from) group[k] = to
      })
    }),
  )
  const groupAt = (p: Place) => [...new Set(b.wires.flatMap((w, i) => (touches(p, w) ? [group[i]] : [])))]

  test(`every connection in the bridge is the one simulated, dots and diodes included, with ${room} extra`, () => {
    const net = new Map<number, string>()
    assert.deepEqual(netlist.map(([part]) => part).sort(), [...parts].sort())
    for (const [part, ...nets] of netlist)
      b.pins[part].forEach((pin, k) => {
        // The centre tap is where two windings meet a wire.
        const at = groupAt(pin)
        assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
        assert.equal(net.get(at[0]) ?? nets[k], nets[k], `${part} pin ${k}`)
        net.set(at[0], nets[k])
      })
    assert.equal(new Set(group).size, net.size, 'no wire is left over')
    assert.equal(new Set(net.values()).size, net.size, 'one group of wires per node')
    assert.deepEqual([...net.values()].sort(), ['0', 'a', 'b', 'bus', 'ct', 'out', 'r', 'x', 'y'])
  })

  test(`joined wires have a dot and crossing ones a hop, with ${room} extra`, () => {
    const crossings: Place[] = []
    b.wires.forEach((wire, i) =>
      b.wires.slice(i + 1).forEach((other) => {
        for (const p of steps(wire)) for (const q of steps(other)) {
          const [level, upright] = p[0][1] === p[1][1] ? [p, q] : [q, p]
          if (level[0][1] !== level[1][1] || upright[0][0] !== upright[1][0]) continue
          const at: Place = [upright[0][0], level[0][1]]
          if (on(at, level) && on(at, upright)) crossings.push(at)
        }
      }),
    )
    for (const p of crossings) {
      const joined = b.wires.some((w) => ends(w).some((e) => same(e, p)))
      const list = joined ? b.joints : b.hops
      // Two ends that meet are just a longer wire.
      const straight = joined && b.wires.filter((w) => touches(p, w)).every((w) => ends(w).some((e) => same(e, p))) && b.wires.filter((w) => touches(p, w)).length === 2
      assert.ok(straight || list.some((q) => same(p, q)), `${joined ? 'no dot' : 'no hop'} at ${p}`)
    }
    for (const p of b.hops) assert.ok(crossings.some((q) => same(p, q)), `a hop over nothing at ${p}`)
    for (const p of b.joints) assert.equal(groupAt(p).length, 1, `a dot that joins two nodes at ${p}`)
  })

  /** Parts a path runs through, and whether it enters at the first pin. */
  const through = (path: Place[]) => {
    const found: Record<string, boolean> = {}
    for (const part of parts)
      for (const [from, to] of steps(path)) {
        if (!on(middle(b.pins[part]), [from, to])) continue
        const [first, second] = b.pins[part]
        found[part] = (to[0] - from[0]) * (second[0] - first[0]) + (to[1] - from[1]) * (second[1] - first[1]) > 0
      }
    return found
  }

  test(`current takes the switches that are on, the way ngspice has it, with ${room} extra`, () => {
    const loop = (left: Arm, right: Arm, reverse?: boolean) => through(b.primaryLoop(left, right, reverse))
    // The bus gives its current out of the first pin, so there it runs backwards.
    assert.deepEqual(loop('upper', 'lower'), { bus: false, s1: true, s4: true, primary: true })
    assert.deepEqual(loop('lower', 'upper'), { bus: false, s2: true, s3: true, primary: false })
    // Back into the bus, as in the dead time of a resonant bridge.
    assert.deepEqual(loop('upper', 'lower', true), { bus: true, s1: false, s4: false, primary: false })
    assert.deepEqual(loop('lower', 'upper', true), { bus: true, s2: false, s3: false, primary: true })
    assert.deepEqual(loop('upper', 'upper'), { s1: true, s3: false, primary: true })
    assert.deepEqual(loop('upper', 'upper', true), { s1: false, s3: true, primary: false })
    assert.deepEqual(loop('lower', 'lower'), { s2: false, s4: true, primary: true })
    assert.deepEqual(loop('lower', 'lower', true), { s2: true, s4: false, primary: false })
    assert.deepEqual(through(b.shortLoop('left')), { bus: false, s1: true, s2: true })
    assert.deepEqual(through(b.shortLoop('right')), { bus: false, s3: true, s4: true })
  })

  test(`the secondary half that conducts is the one its dot and diode allow, with ${room} extra`, () => {
    // Current into the primary's dot comes out of the secondary's dot, the first pin.
    assert.deepEqual(through(b.halfPath('upper')), { upperHalf: false, upperDiode: true })
    assert.deepEqual(through(b.halfPath('lower')), { lowerHalf: true, lowerDiode: true })
    assert.deepEqual(through(b.outputFlows.coil), { coil: true })
    assert.deepEqual(through(b.outputFlows.back), {})
    assert.deepEqual(through(b.outputFlows.capacitor), { capacitor: true })
    assert.deepEqual(through(b.outputFlows.load), { load: true })
  })

  test(`current is drawn only where there is a wire or a part, with ${room} extra`, () => {
    const arms: Arm[] = ['upper', 'lower']
    const paths = [
      ...arms.flatMap((l) => arms.map((r) => b.primaryLoop(l, r))),
      b.shortLoop('left'), b.shortLoop('right'), b.halfPath('upper'), b.halfPath('lower'), ...Object.values(b.outputFlows),
    ]
    const drawn = [...b.wires.flatMap(steps), ...Object.values(b.pins)]
    for (const [[x, y], to] of paths.flatMap(steps)) {
      const [dx, dy] = [Math.sign(to[0] - x), Math.sign(to[1] - y)]
      for (let p: Place = [x, y]; !same(p, to); p = [p[0] + dx, p[1] + dy])
        assert.ok(drawn.some((s) => on(p, s)), `nothing drawn at ${p}`)
    }
  })

  test(`the tank can take the place of one stretch of the wire from the left leg, with ${room} extra`, () => {
    assert.ok(b.wires.some((w) => w === b.link))
    assert.ok(b.link[1][0] - b.link[0][0] >= room)
  })
}

test('a larger current never gets smaller dots', () => {
  for (let amps = 0; amps < 100; amps += 0.1) assert.ok(dotWidth(amps + 0.1) > dotWidth(amps))
  assert.equal(dotWidth(-8), dotWidth(8))
  assert.ok(dotWidth(100) < 10, 'they still fit on the wire')
})
