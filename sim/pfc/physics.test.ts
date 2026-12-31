import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { dotSize, JOINTS, pathsOf, PINS, WIRES, type Net, type Part, type Point } from '../../src/games/pfc/board.ts'
import {
  AIM, ALIKE, aimOf, averagesAt, BUS, coilAt, currentsOf, cyclesOf, delivered, DOUBLED, EFFICIENCY, EVENTS, HIGHEST, leastAmps, LOAD, LOWEST,
  MAINS, MAINS_PEAK, misshapeOf, momentAt, NEAR, neededAmps, offBy, PERIOD, PILED, POWER_FACTOR, runOf, shapeOf, SLICES, SOCKET, STEADY,
  unsteadyOf, ZOOM, zoomStart, type Currents, type Event,
} from '../../src/games/pfc/physics.ts'

type Reference = {
  netlist: Record<Part, [Net, Net]>
  shapes: {
    duties: number[]; watts: number; amps: number; powerFactor: number; slices: number[]
    zoom: { slice: number; at: number; coil: number; switch: number; valve: number; mains: number }[]
  }[]
  events: {
    watts: [number, number]; mains: [number, number]; amps: [number, number]; at: number; follow: number
    ends: number[]; lowest: number; highest: number; powerFactor: number; efficiency: number
    moments: { t: number; mains: number; coil: number; switch: number; valve: number; capacitor: number; load: number; bus: number }[]
  }[]
}
const reference: Reference = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, within: number, what: string) =>
  assert.ok(Math.abs(a - b) <= within, `${what}: ${a.toFixed(3)} against ${b.toFixed(3)}`)
const percent = (...columns: number[]) => columns.map((d) => d / 100)
const whole = (...half: number[]) => percent(...half, ...[...half].reverse())
const shaped = (duties: number[]) => shapeOf(cyclesOf(duties))

/* —— Round 1 —— */

for (const run of reference.shapes) {
  const name = `on-times ${run.duties.slice(0, 4).join(' ')} (mirrored)`
  const cycles = cyclesOf(run.duties)
  const game = shapeOf(cycles)
  if (run.watts > 10_000) {
    test(`${name}: the current runs away in both`, () => assert.ok(game.amps > PILED && run.amps > PILED))
    continue
  }
  test(name, () => {
    near(game.watts, run.watts, run.watts * 0.02, 'power')
    near(game.amps, run.amps, run.amps * 0.02, 'current')
    near(game.powerFactor, run.powerFactor, 0.001, 'power factor')
    run.slices.forEach((amps, k) => near(game.slices[k], amps, 0.05 + amps * 0.025, `slice ${k}`))
  })
  test(`${name}: every current in the zoom is the one in ngspice`, () => {
    for (const s of run.zoom) {
      const from = zoomStart(s.slice)
      const now = currentsOf(coilAt(cycles.slice(from, from + ZOOM), s.at * PERIOD))
      const what = `slice ${s.slice} at ${s.at}`
      // The bridge takes about a volt, which is most of what is missing here.
      near(now.in, s.coil, 1.4, `coil, ${what}`)
      near(now.in, s.mains, 1.4, `mains, ${what}`)
      near(now.low, s.switch, 1.4, `switch, ${what}`)
      near(now.out, s.valve, 1.4, `diode, ${what}`)
    }
  })
}

test('the bus sits above the mains peak, and so does the lowest limit', () => {
  near(MAINS_PEAK, 311, 0.5, 'mains peak')
  assert.ok(LOWEST > MAINS_PEAK)
})

test('no shape needs less current than a sine', () => {
  for (const { duties } of reference.shapes) {
    const { watts, amps } = shaped(duties)
    assert.ok(amps >= leastAmps(watts))
  }
  near(leastAmps(3000), 3000 / MAINS, 1e-9, 'sine')
})

test('the dashed line carries 3 kW to the output', () => {
  near((MAINS * AIM * EFFICIENCY) / Math.SQRT2, LOAD, 1e-6, 'power')
  const mean = Array.from({ length: SLICES }, (_, k) => aimOf(k)).reduce((a, b) => a + b) / SLICES
  near(mean, (AIM * 2) / Math.PI, 1e-9, 'mean')
})

test('step 1: 14 % reaches the line in the middle, the start does not', () => {
  const middle = (d: number) => [3, 4].map((k) => offBy(shaped(percent(0, 0, 0, d, d, 0, 0, 0)), k))
  for (const off of middle(14)) assert.ok(Math.abs(off) < NEAR)
  for (const off of middle(10)) assert.ok(off < -NEAR)
  const room = [13, 13.5, 14, 14.5, 15].filter((d) => middle(d).every((off) => Math.abs(off) < NEAR))
  assert.ok(room.length >= 3, `${room}`)
})

test('step 2: the same on-time everywhere is not enough, whatever it is', () => {
  for (let d = 0; d <= 30; d += 0.5) assert.ok(misshapeOf(shaped(whole(d, d, d, d))), `${d} %`)
})

test('step 2: nor is more in the middle alone', () => {
  for (let d = 0; d <= 30; d += 0.5) assert.ok(misshapeOf(shaped(percent(0, 0, 0, d, d, 0, 0, 0))), `${d} %`)
})

test('step 2: longer on-times at the ends give 3 kW with more than 1 A to spare', () => {
  const { watts, amps, powerFactor } = shaped(whole(26, 21.5, 17, 14))
  assert.ok(watts * EFFICIENCY >= LOAD)
  assert.ok(powerFactor >= ALIKE + 0.01)
  assert.ok(amps < SOCKET - 1)
  // Every column can be off by one step in the same direction.
  for (const by of [-0.5, 0.5]) assert.equal(misshapeOf(shaped(whole(26 + by, 21.5 + by, 17 + by, 14 + by / 2))), undefined, `${by}`)
})

/* —— Rounds 2 and 3 —— */

const settingOf = ({ watts, mains, amps, at, follow }: Reference['events'][number]): [Event, number] => [
  { watts, mains, amps: amps[0], at, follow }, amps[1],
]

for (const e of reference.events) {
  const name = `${e.watts.join(' to ')} W, ${e.mains.join(' to ')} V, ${e.amps.join(' to ')} A`
  const run = runOf(...settingOf(e))
  test(`${name}: the bus`, () => {
    let [lowest, highest] = [BUS, BUS]
    for (const { bus } of run.moments) [lowest, highest] = [Math.min(lowest, bus), Math.max(highest, bus)]
    e.ends.forEach((volts, k) => near(momentAt(run, k + 1).bus, volts, 2.5, `after half cycle ${k + 1}`))
    near(lowest, e.lowest, 2.5, 'lowest')
    near(highest, e.highest, 2.5, 'highest')
    near(e.efficiency, POWER_FACTOR * EFFICIENCY, 0.015, 'share that arrives')
    assert.ok(e.powerFactor > 0.99)
  })
  test(`${name}: the current in every branch, averaged over the switching`, () => {
    for (const m of e.moments) {
      const now = averagesAt(momentAt(run, m.t))
      const what = `after ${m.t} half cycles`
      near(now.in, m.mains, 0.1, `mains, ${what}`)
      near(Math.abs(now.in), m.coil, 0.1, `coil, ${what}`)
      near(now.low, m.switch, 0.5, `switch, ${what}`)
      near(now.out, m.valve, 0.5, `diode, ${what}`)
      near(now.capacitor, m.capacitor, 0.5, `capacitor, ${what}`)
      near(now.load, m.load, 0.05, `load, ${what}`)
    }
  })
}

test('currents add up at every node', () => {
  const sums = ({ in: i, low, out, capacitor, load }: Currents) => {
    near(Math.abs(i), low + out, 1e-9, 'behind the coil')
    near(out, capacitor + load, 1e-9, 'on the bus')
  }
  for (const m of runOf(DOUBLED, 11.6).moments) sums(averagesAt(m))
  const cycles = cyclesOf(whole(26, 21.5, 17, 14)).slice(0, ZOOM)
  for (let t = 0; t < ZOOM * PERIOD; t += PERIOD / 50) sums(currentsOf(coilAt(cycles, t)))
})

test('3 kW takes 14.5 A from the socket, as on the page and on the home page', () => {
  near(neededAmps(MAINS, LOAD), 14.5, 0.05, 'current')
  near(delivered(MAINS, neededAmps(MAINS, LOAD)), LOAD, 1e-9, 'and back')
})

const STEPS = Array.from({ length: SOCKET * 5 + 1 }, (_, i) => i / 5)
const onSlider = (amps: number) => Math.round(amps * 5) / 5

test('rounds 2 and 3: the old current fails, the balance works, and there is room around it', () => {
  for (const event of [DOUBLED, ...EVENTS.flat()]) {
    const what = `${event.watts} W at ${event.mains} V`
    const balance = onSlider(neededAmps(event.mains[1], event.watts[1]))
    assert.ok(unsteadyOf(runOf(event, onSlider(event.amps))), `${what}: old current`)
    assert.equal(unsteadyOf(runOf(event, balance)), undefined, `${what}: balance`)
    const good = STEPS.filter((amps) => !unsteadyOf(runOf(event, amps)))
    assert.ok(good.length >= 6, `${what}: ${good}`)
    assert.ok(good.includes(onSlider(balance - 0.2)) && good.includes(onSlider(balance + 0.4)), `${what}: ${good}`)
    assert.ok(balance <= SOCKET - 1, `${what}: ${balance} A leaves room to the socket`)
  }
})

test('round 3: what solved the step before does not solve the next one', () => {
  const [first, second] = EVENTS
  for (const next of second)
    for (const before of [DOUBLED, ...first]) assert.ok(unsteadyOf(runOf(next, onSlider(neededAmps(before.mains[1], before.watts[1])))))
  for (const next of first) assert.ok(unsteadyOf(runOf(next, onSlider(neededAmps(MAINS, DOUBLED.watts[1])))))
})

test('at a limit the supply stops and the bus stays charged', () => {
  for (const [amps, volts] of [[0, LOWEST], [SOCKET, HIGHEST]]) {
    const { stop, moments } = runOf(DOUBLED, amps)
    assert.equal(stop?.volts, volts)
    for (const m of moments.filter(({ t }) => t >= stop!.at)) assert.deepEqual([m.bus, Math.abs(m.amps), m.watts], [volts, 0, 0])
  }
  assert.ok(STEADY[0] > LOWEST && STEADY[1] < HIGHEST)
})

/* —— The drawing —— */

test('a larger current never has smaller dots, and no current has none', () => {
  assert.equal(dotSize(0), 0)
  let last = 0
  // To the tip of the tallest triangle before the current runs away.
  for (let a = 0.01; a < 72; a *= 1.05) {
    assert.ok(dotSize(a) > last, `${a} A`)
    assert.equal(dotSize(-a), dotSize(a))
    last = dotSize(a)
  }
  assert.ok(dotSize(1000) >= last)
})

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

test('every connection in the drawing is the one simulated', () => {
  assert.deepEqual(Object.keys(PINS).sort(), Object.keys(reference.netlist).sort())
  const groupAt = groups()
  const net = new Map<number, string>()
  for (const [part, nets] of Object.entries(reference.netlist))
    PINS[part as Part].forEach((pin, k) => {
      const at = [...groupAt(pin)]
      assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
      assert.equal(net.get(at[0]) ?? nets[k], nets[k], `${part} pin ${k}`)
      net.set(at[0], nets[k])
    })
  assert.equal(net.size, 6)
  assert.equal(new Set(net.values()).size, 6, 'no two nodes are joined')
})

test('no wires cross without a dot', () => {
  const steps = WIRES.flatMap((w, i) => w.slice(1).map((b, k) => ({ i, a: w[k], b })))
  for (const p of steps)
    for (const q of steps) {
      if (p.i === q.i || p.a[0] !== p.b[0] || q.a[1] !== q.b[1]) continue
      const at: Point = [p.a[0], q.a[1]]
      if (!on(at, [p.a, p.b]) || !on(at, [q.a, q.b])) continue
      const corner = [WIRES[p.i], WIRES[q.i]].every((w) => ends(w).some(([x, y]) => x === at[0] && y === at[1]))
      assert.ok(corner || JOINTS.some(([x, y]) => x === at[0] && y === at[1]), `nothing at ${at}`)
    }
})

const steps = (path: Point[]) => path.slice(1).map((b, i): [Point, Point] => [path[i], b])

test('the moving current follows the wires and has a dot at every joint', () => {
  const drawn = [...WIRES.flatMap(steps), ...Object.values(PINS)]
  for (const arm of ['in', 'low', 'out', 'capacitor', 'load'] as const)
    for (const amps of [1, -1])
      for (const [a, b] of pathsOf(arm, amps).flatMap(steps)) {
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

test('current passes every diode the way it points, and the bridge turns the mains round', () => {
  const through = (arm: 'in' | 'out', amps: number) =>
    (['d1', 'd2', 'd3', 'd4', 'valve'] as const).filter((d) => {
      const [from, to] = PINS[d]
      const inside = (p: Point) => [p[0] * (to[0] - from[0]) + p[1] * (to[1] - from[1])][0]
      const step = pathsOf(arm, amps).flatMap(steps).find((s) => on(from, s) && on(to, s))
      if (step) assert.ok(inside(step[1]) > inside(step[0]), `${d} at ${amps} A`)
      return step
    })
  assert.deepEqual(through('in', 1), ['d1', 'd4'])
  assert.deepEqual(through('in', -1), ['d2', 'd3'])
  assert.deepEqual(through('out', 1), ['valve'])
})

test('the worked example on the page: current and peak at 220 V and 187 V, and without PFC', () => {
  assert.equal(Math.round(LOAD / EFFICIENCY / 10) * 10, 3160)
  for (const [mains, watts, amps, peak] of [[MAINS, LOAD, '14.5', '20.5'], [187, LOAD, '17.1', '24.1'], [187, 2600, '14.8', '20.9']] as const) {
    assert.equal(neededAmps(mains, watts).toFixed(1), amps)
    assert.equal((neededAmps(mains, watts) * Math.SQRT2).toFixed(1), peak)
    assert.equal(neededAmps(mains, watts) < SOCKET, amps !== '17.1')
  }
  assert.ok(EVENTS.flat().some((e) => e.mains[1] === 187 && e.watts[1] === 2600))
  assert.equal(Math.round(LOAD / (EFFICIENCY * MAINS * 0.65)), 22)
  assert.equal(Math.round(MAINS * Math.SQRT2), 311)
})
