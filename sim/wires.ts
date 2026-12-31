/** Checks a circuit drawing against the netlist that ngspice ran. */
import assert from 'node:assert/strict'

type Point = [number, number]
type Pins = Record<string, [Point, Point]>
export type Netlist = [part: string, from: string, to: string][]

const on = ([x, y]: Point, [[ax, ay], [bx, by]]: [Point, Point]) =>
  (bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
  x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)
const steps = (path: Point[]) => path.slice(1).map((b, i): [Point, Point] => [path[i], b])
const touches = (p: Point, wire: Point[]) => steps(wire).some((s) => on(p, s))
const ends = (wire: Point[]) => [wire[0], wire[wire.length - 1]]

/** Joins up the wires, and checks that every pin is on the node it has in the netlist and no two nodes meet. */
export function sameNet(netlist: Netlist, pins: Pins, wires: Point[][]) {
  const group = wires.map((_, i) => i)
  wires.forEach((a, i) =>
    wires.forEach((b, j) => {
      if (!ends(a).some((p) => touches(p, b))) return
      const [from, to] = [group[i], group[j]]
      group.forEach((g, k) => {
        if (g === from) group[k] = to
      })
    }),
  )
  assert.deepEqual(Object.keys(pins).sort(), netlist.map(([part]) => part).sort())
  const net = new Map<number, string>()
  for (const [part, ...nodes] of netlist)
    pins[part].forEach((pin, k) => {
      const at = [...new Set(wires.flatMap((w, i) => (touches(pin, w) ? [group[i]] : [])))]
      assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
      assert.equal(net.get(at[0]) ?? nodes[k], nodes[k], `${part} pin ${k}`)
      net.set(at[0], nodes[k])
    })
  const nodes = new Set(netlist.flatMap(([, ...n]) => n))
  assert.equal(net.size, nodes.size, 'no node is in two pieces')
  assert.equal(new Set(net.values()).size, nodes.size, 'no two nodes are joined')
}

/** The parts a path goes through from pin to pin, with `+` when it enters at the first pin and `-` at the second. */
export function through(path: Point[], pins: Pins) {
  return Object.entries(pins)
    .flatMap(([part, [a, b]]) => {
      const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const step = steps(path).find((s) => on(middle, s))
      if (!step) return []
      const same = (step[1][0] - step[0][0]) * (b[0] - a[0]) + (step[1][1] - step[0][1]) * (b[1] - a[1])
      return [`${same > 0 ? '+' : '-'}${part}`]
    })
    .sort()
}

/** Every bit of a path lies on a wire or a part. */
export function isDrawn(path: Point[], pins: Pins, wires: Point[][]) {
  const drawn = [...wires.flatMap(steps), ...Object.values(pins)]
  for (const [a, b] of steps(path)) {
    const [dx, dy] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]
    for (let p: Point = [...a]; p[0] !== b[0] || p[1] !== b[1]; p = [p[0] + dx, p[1] + dy])
      assert.ok(drawn.some((s) => on(p, s)), `nothing drawn at ${p}`)
  }
}

/** A dot wherever a wire ends on the middle of another, and nowhere else. */
export function hasJoints(wires: Point[][], joints: Point[]) {
  const wanted = wires.flatMap((w) =>
    ends(w).filter((p) => wires.some((o) => o !== w && touches(p, o) && !ends(o).some((q) => q.join() === p.join()))),
  )
  assert.deepEqual([...new Set(joints.map(String))].sort(), [...new Set(wanted.map(String))].sort())
}
