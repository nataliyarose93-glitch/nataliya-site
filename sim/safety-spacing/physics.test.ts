import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { APART, check, copperOf, fits, HIGHLAND, SLOTTED, startOf, type Setup, type Task } from '../../src/games/safety-spacing/boards.ts'
import { box, clearance, creepage, inspect, NEED, SPARE, upTo, type Copper, type Path, type Point } from '../../src/games/safety-spacing/physics.ts'

const reference: (Copper & { air: number; surface: number })[] = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

reference.forEach((run, n) => {
  test(`board ${n}: the shortest ways match the fast marching solver`, () => {
    for (const [what, game, solver] of [['air', clearance(run).length, run.air], ['surface', creepage(run).length, run.surface]] as const) {
      assert.ok(Math.abs(game - solver) < 0.3, `${what}: ${game.toFixed(3)} against ${solver}`)
    }
  })
})

const boards: [string, Task][] = [...APART.map((t, i) => [`apart ${i}`, t] as [string, Task]), ...SLOTTED.map((t, i) => [`slot ${i}`, t] as [string, Task]), ['highland', HIGHLAND[0]]]

/** One layout per board that the browser tests play too. */
const SOLVED: Record<string, Setup> = {
  'apart 0': { at: { plug: [28, 18] } },
  'apart 1': { at: { probe: [28.5, 18] } },
  'apart 2': { at: { plug: [29, 4.5], screw: [14.5, 11] } },
  'slot 0': { at: {}, slot: { at: [16.5, 12], width: 1.6 } },
  'slot 1': { at: { chip: [25, 12.5] }, slot: { at: [20, 12.5], width: 1.6 } },
  highland: { at: { chip: [25.5, 7.5], screw: [15, 19] }, slot: { at: [20, 8], width: 2.6 } },
}

let seed = 5
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const half = (v: number) => Math.round(v * 2) / 2
/** A layout that a player could reach, or nothing if two parts would overlap. */
function anyLayout(task: Task): Setup | undefined {
  let setup = startOf(task)
  for (const p of task.pieces) {
    if (!p.roam) continue
    const [x, y, w, h] = p.roam
    const to: Point = [half(x + random() * w), half(y + random() * h)]
    if (!fits(task, setup, p.id, to)) return
    setup = { ...setup, at: { ...setup.at, [p.id]: to } }
  }
  if (!task.slot) return setup
  const at: Point = [half(2 + random() * 30), half(random() * 24)]
  return fits(task, setup, 'slot', at) ? { ...setup, slot: { at, width: 0.4 + Math.round(random() * 18) / 5 } } : undefined
}

for (const [name, task] of boards) {
  test(`${name}: unsafe as given, and it can be solved with room to spare`, () => {
    assert.ok(['spark', 'ant'].includes(check(task, startOf(task)).verdict))
    const start = startOf(task)
    const solved = { at: { ...start.at, ...SOLVED[name].at }, slot: SOLVED[name].slot }
    for (const [id, to] of Object.entries(SOLVED[name].at)) assert.ok(fits(task, solved, id, to), id)
    assert.equal(check(task, solved).verdict, 'good')
  })
  test(`${name}: nothing unsafe is ever accepted`, () => {
    let good = 0
    let tried = 0
    while (tried < 3000) {
      const setup = anyLayout(task)
      if (!setup) continue
      tried++
      const { air, surface, verdict } = check(task, setup)
      assert.ok(surface.length >= air.length - 1e-6, 'along the surface is never shorter than through the air')
      if (verdict !== 'good') continue
      good++
      assert.ok(air.length >= task.needAir + SPARE - 1e-6 && surface.length >= NEED.surface + SPARE - 1e-6)
      if (task.slot) assert.ok(setup.slot!.width >= 1.2 - 1e-6)
    }
    assert.ok(good > 0 && good < tried * 0.4, `${good} of ${tried}`)
  })
}

test('the boards that ask for a slot cannot be solved without one', () => {
  for (const [name, task] of boards.filter(([, t]) => t.slot)) {
    for (let i = 0; i < 4000; i++) {
      const setup = anyLayout(task)
      if (setup) assert.notEqual(inspect({ ...copperOf(task, setup), slot: undefined }, task.needAir).verdict, 'good', name)
    }
  }
})

const pair = (slot?: Copper['slot']): Copper => ({ hot: [box([4, 10, 6, 4])], safe: [box([16, 10, 6, 4])], loose: [], slot })
test('a slot lengthens the way along the surface and leaves the air alone', () => {
  const [plain, cut, narrow] = [undefined, 2, 0.8].map((width) => pair(width ? { x: 13, y: 12, width, length: 12 } : undefined))
  assert.equal(clearance(plain).length, 6)
  assert.equal(creepage(plain).length, 6)
  assert.equal(clearance(cut).length, 6)
  assert.ok(creepage(cut).length > 9)
  assert.equal(creepage(narrow).length, 6)
})

test('the example on the page: 14.6 mm with square ends, about 13.9 mm with round ones', () => {
  const point = (x: number): Copper['hot'] => [box([x, 11.99, 0.001, 0.02])]
  const got = creepage({ hot: point(9.999), safe: point(16), loose: [], slot: { x: 13, y: 12, width: 2, length: 12 } }).length
  assert.ok(Math.abs(got - 13.9) < 0.06, String(got))
  assert.ok(Math.abs(2 * Math.hypot(2, 6) + 2 - 14.6) < 0.06)
})

test('loose metal is a stepping stone', () => {
  const c: Copper = { hot: [box([0, 10, 5, 4])], safe: [box([17, 10, 5, 4])], loose: [box([9, 10, 4, 4])] }
  assert.equal(clearance({ ...c, loose: [] }).length, 12)
  assert.equal(clearance(c).length, 8)
  assert.equal(clearance({ ...c, loose: [box([5.5, 10, 4, 4])] }).length, 7.5)
})

test('a traveller stops after as many mm as it has strength for', () => {
  const measure = (points: Point[], free: number[] = []) => points.slice(1).reduce((sum, p, i) => sum + (free.includes(i) ? 0 : Math.hypot(p[0] - points[i][0], p[1] - points[i][1])), 0)
  for (const [, task] of boards) {
    const { air, surface } = check(task, startOf(task))
    for (const way of [air, surface] as Path[]) {
      assert.ok(Math.abs(measure(way.points, way.free) - way.length) < 1e-6)
      assert.ok(Math.abs(measure(upTo(way, way.length / 2), way.free) - way.length / 2) < 1e-6)
    }
  }
})
