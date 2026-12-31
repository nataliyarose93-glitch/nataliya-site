/** Checks for circuit drawings: the board of a level against the netlist that was simulated. */
import assert from 'node:assert/strict'
import type { Point } from '../src/games/kit/board.ts'

type Pins = Record<string, [Point, Point]>
export type Netlist = [part: string, ...nets: [string, string]][]

const on = ([x, y]: Point, [[ax, ay], [bx, by]]: [Point, Point]) =>
  (bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
  x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)
const steps = (path: Point[]) => path.slice(1).map((b, i): [Point, Point] => [path[i], b])
const touches = (p: Point, wire: Point[]) => steps(wire).some((s) => on(p, s))
const ends = (wire: Point[]) => [wire[0], wire[wire.length - 1]]

/** Every pin ends on the node it has in the netlist, and no two nodes are joined. */
export function sameConnections(pins: Pins, wires: Point[][], netlist: Netlist) {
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
  const net = new Map<number, string>()
  assert.equal(netlist.length, Object.keys(pins).length)
  for (const [part, ...nets] of netlist)
    pins[part].forEach((pin, k) => {
      const at = [...new Set(wires.flatMap((w, i) => (touches(pin, w) ? [group[i]] : [])))]
      assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
      assert.equal(net.get(at[0]) ?? nets[k], nets[k], `${part} pin ${k}`)
      net.set(at[0], nets[k])
    })
  const nodes = new Set(netlist.flatMap(([, ...nets]) => nets)).size
  assert.equal(net.size, nodes)
  assert.equal(new Set(net.values()).size, nodes, 'no two nodes are joined')
}

/** The parts a drawn current goes through. It may only run along what is drawn. */
export function passes(path: Point[], pins: Pins, wires: Point[][]) {
  const drawn = [...wires.flatMap(steps), ...Object.values(pins)]
  for (const [a, b] of steps(path)) {
    const [dx, dy] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]
    for (let p: Point = [...a]; p[0] !== b[0] || p[1] !== b[1]; p = [p[0] + dx, p[1] + dy])
      assert.ok(drawn.some((s) => on(p, s)), `nothing drawn at ${p}`)
  }
  return Object.keys(pins)
    .filter((part) => {
      const [[ax, ay], [bx, by]] = pins[part]
      return touches([(ax + bx) / 2, (ay + by) / 2], path)
    })
    .sort()
}

/** A wire that ends in the middle of another has a dot there. */
export function dotted(wires: Point[][], joints: Point[]) {
  for (const wire of wires)
    for (const p of ends(wire))
      if (wires.some((w) => w !== wire && touches(p, w) && !ends(w).some((q) => q.join() === p.join())))
        assert.ok(joints.some((q) => q.join() === p.join()), `no dot at ${p}`)
}
