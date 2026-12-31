import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { board, dotWidth, type Arm, type Leg, type Place } from '../../src/games/full-bridge/board.ts'
import { COIL_ROOM, coilIn, TANK_ROOM, tankIn } from '../../src/games/full-bridge/tank.ts'

/** The netlists that the `run.py` of each level simulates and checks against its own deck. */
const netlistOf = (folder: string): [string, string, string][] =>
  JSON.parse(readFileSync(new URL(`../${folder}/reference.json`, import.meta.url), 'utf8')).netlist

const withTank = (magnet = false) => {
  const b = board(TANK_ROOM, { bodies: true, outputCoil: false, magnet })
  const tank = tankIn(b.link)
  return { ...b, pins: { ...b.pins, ...tank.pins }, wires: [...b.wires.filter((w) => w !== b.link), ...tank.wires] }
}
const withCoil = () => {
  const b = board(COIL_ROOM, { bodies: true })
  const coil = coilIn(b.link)
  return { ...b, pins: { ...b.pins, ...coil.pins }, wires: [...b.wires.filter((w) => w !== b.link), ...coil.wires] }
}
const drawings = [
  { name: 'the bridge', netlist: netlistOf('bridge'), b: board(), coil: true },
  { name: 'the bridge with 90 extra', netlist: netlistOf('bridge'), b: board(90), coil: true },
  { name: 'the bridge with a tank', netlist: netlistOf('llc'), b: withTank(), coil: false },
  { name: 'the bridge with a tank and a magnetising coil', netlist: netlistOf('power-stage'), b: withTank(true), coil: false },
  { name: 'the bridge with a series coil', netlist: netlistOf('phase-shift'), b: withCoil(), coil: true },
]

const on = ([x, y]: Place, [[ax, ay], [bx, by]]: [Place, Place]) =>
  (bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
  x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)
const steps = (path: Place[]) => path.slice(1).map((b, i): [Place, Place] => [path[i], b])
const touches = (p: Place, wire: Place[]) => steps(wire).some((s) => on(p, s))
const ends = (wire: Place[]) => [wire[0], wire[wire.length - 1]]
const same = (a: Place, b: Place) => a[0] === b[0] && a[1] === b[1]
const middle = ([[ax, ay], [bx, by]]: [Place, Place]): Place => [(ax + bx) / 2, (ay + by) / 2]

for (const { name, netlist, b, coil } of drawings) {
  const pins = b.pins as Record<string, [Place, Place]>
  const parts = Object.keys(pins)
  /** What the current runs through between the left leg and the right one. */
  const tank = Object.fromEntries(['tankCoil', 'tankCapacitor', 'seriesCoil'].filter((part) => part in pins).map((part) => [part, true]))
  const reversed = (found: Record<string, boolean>) => Object.fromEntries(Object.entries(found).map(([part, way]) => [part, !way]))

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

  test(`every connection is the one simulated, dots and diodes included: ${name}`, () => {
    const net = new Map<number, string>()
    assert.deepEqual(netlist.map(([part]) => part).sort(), [...parts].sort())
    for (const [part, ...nets] of netlist)
      pins[part].forEach((pin, k) => {
        // The centre tap is where two windings meet a wire.
        const at = groupAt(pin)
        assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
        assert.equal(net.get(at[0]) ?? nets[k], nets[k], `${part} pin ${k}`)
        net.set(at[0], nets[k])
      })
    assert.equal(new Set(group).size, net.size, 'no wire is left over')
    assert.equal(new Set(net.values()).size, net.size, 'one group of wires per node')
    assert.deepEqual([...net.values()].sort(), [...new Set(netlist.flatMap(([, ...nets]) => nets))].sort())
  })

  test(`joined wires have a dot and crossing ones a hop: ${name}`, () => {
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
        if (!on(middle(pins[part]), [from, to])) continue
        const [first, second] = pins[part]
        found[part] = (to[0] - from[0]) * (second[0] - first[0]) + (to[1] - from[1]) * (second[1] - first[1]) > 0
      }
    return found
  }

  test(`current takes the switches that are on, the way ngspice has it: ${name}`, () => {
    const loop = (left: Arm, right: Arm, reverse?: boolean, diodes?: Leg[]) => through(b.primaryLoop(left, right, reverse, diodes))
    const across = { ...tank, primary: true }
    const back = reversed(across)
    // The bus gives its current out of the first pin, so there it runs backwards.
    assert.deepEqual(loop('upper', 'lower'), { bus: false, s1: true, s4: true, ...across })
    assert.deepEqual(loop('lower', 'upper'), { bus: false, s2: true, s3: true, ...back })
    // Back into the bus, as in the dead time of a resonant bridge.
    assert.deepEqual(loop('upper', 'lower', true), { bus: true, s1: false, s4: false, ...back })
    assert.deepEqual(loop('lower', 'upper', true), { bus: true, s2: false, s3: false, ...across })
    assert.deepEqual(loop('upper', 'upper'), { s1: true, s3: false, ...across })
    assert.deepEqual(loop('upper', 'upper', true), { s1: false, s3: true, ...back })
    assert.deepEqual(loop('lower', 'lower'), { s2: false, s4: true, ...across })
    assert.deepEqual(loop('lower', 'lower', true), { s2: true, s4: false, ...back })
    if (pins.d1) {
      // With every switch open the current can only go the way the diodes allow, back into the bus.
      const both: Leg[] = ['left', 'right']
      assert.deepEqual(loop('lower', 'upper', true, both), { bus: true, d2: true, d3: true, ...across })
      assert.deepEqual(loop('upper', 'lower', true, both), { bus: true, d1: true, d4: true, ...back })
      assert.deepEqual(loop('upper', 'upper', false, ['right']), { s1: true, d3: true, ...across })
    }
    assert.deepEqual(through(b.shortLoop('left')), { bus: false, s1: true, s2: true })
    assert.deepEqual(through(b.shortLoop('right')), { bus: false, s3: true, s4: true })
    if (pins.d1) {
      // Backwards through a diode that hasn't turned off yet.
      assert.deepEqual(through(b.shortLoop('left', 'upper')), { bus: false, d1: false, s2: true })
      assert.deepEqual(through(b.shortLoop('left', 'lower')), { bus: false, s1: true, d2: false })
      assert.deepEqual(through(b.shortLoop('right', 'upper')), { bus: false, d3: false, s4: true })
      assert.deepEqual(through(b.shortLoop('right', 'lower')), { bus: false, s3: true, d4: false })
    }
  })

  test(`the secondary half that conducts is the one its dot and diode allow: ${name}`, () => {
    // Current into the primary's dot comes out of the secondary's dot, the first pin.
    assert.deepEqual(through(b.halfPath('upper')), { upperHalf: false, upperDiode: true })
    assert.deepEqual(through(b.halfPath('lower')), { lowerHalf: true, lowerDiode: true })
    assert.deepEqual(through(b.outputFlows.coil), coil ? { coil: true } : {})
    assert.deepEqual(through(b.outputFlows.back), {})
    assert.deepEqual(through(b.outputFlows.capacitor), { capacitor: true })
    assert.deepEqual(through(b.outputFlows.load), { load: true })
  })

  if (pins.magnet)
    test(`the current splits between the magnetising coil and the winding, and joins again: ${name}`, () => {
      const [from, to] = pins.magnet
      const outside = { ...tank }
      // Everything of the loop but the transformer, the same way round.
      assert.deepEqual(through(b.outerPath('upper', 'lower')), { bus: false, s1: true, s4: true, ...outside })
      assert.deepEqual(through(b.outerPath('lower', 'upper')), { bus: false, s2: true, s3: true, ...reversed(outside) })
      assert.deepEqual(through(b.outerPath('lower', 'upper', true, ['left', 'right'])), { bus: true, d2: true, d3: true, ...outside })
      assert.deepEqual(through(b.branches.magnet), { magnet: true })
      assert.deepEqual(through(b.branches.winding), { primary: true })
      for (const path of Object.values(b.branches)) assert.deepEqual(ends(path), [from, to])
      // Down through the branches means in at the top from outside, and the other way round.
      assert.deepEqual(ends(b.outerPath('upper', 'lower')), [to, from])
      assert.deepEqual(ends(b.outerPath('lower', 'upper')), [from, to])
      assert.deepEqual(ends(b.outerPath('upper', 'lower', true)), [from, to])
    })

  test(`current is drawn only where there is a wire or a part: ${name}`, () => {
    const arms: Arm[] = ['upper', 'lower']
    const paths = [
      ...arms.flatMap((l) => arms.map((r) => b.primaryLoop(l, r))),
      ...(pins.d1 ? arms.flatMap((l) => arms.map((r) => b.primaryLoop(l, r, false, ['left', 'right']))) : []),
      ...(pins.d1 ? arms.flatMap((arm) => [b.shortLoop('left', arm), b.shortLoop('right', arm)]) : []),
      b.shortLoop('left'), b.shortLoop('right'), b.halfPath('upper'), b.halfPath('lower'), ...Object.values(b.outputFlows),
      ...(pins.magnet ? [...Object.values(b.branches), ...arms.flatMap((l) => arms.map((r) => b.outerPath(l, r, false, ['left', 'right'])))] : []),
    ]
    const drawn = [...b.wires.flatMap(steps), ...Object.values(pins)]
    for (const [[x, y], to] of paths.flatMap(steps)) {
      const [dx, dy] = [Math.sign(to[0] - x), Math.sign(to[1] - y)]
      for (let p: Place = [x, y]; !same(p, to); p = [p[0] + dx, p[1] + dy])
        assert.ok(drawn.some((s) => on(p, s)), `nothing drawn at ${p}`)
    }
  })

}

test('there is room for a tank wherever the bridge leaves some', () => {
  for (const room of [0, 90]) {
    const b = board(room)
    assert.ok(b.wires.some((w) => w === b.link))
    assert.ok(b.link[1][0] - b.link[0][0] >= room)
  }
})

test('a larger current never gets smaller dots', () => {
  for (let amps = 0; amps < 100; amps += 0.1) assert.ok(dotWidth(amps + 0.1) > dotWidth(amps))
  assert.equal(dotWidth(-8), dotWidth(8))
  assert.ok(dotWidth(100) < 10, 'they still fit on the wire')
})
