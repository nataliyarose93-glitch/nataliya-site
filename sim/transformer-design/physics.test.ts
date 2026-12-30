import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { acFactor, windingOhms } from '../../src/games/magnetics/physics.ts'
import {
  CORE, DESIGN_MM, FREQ, gapFor, litz, magnetizing, peakFlux, primaryAmps, RATIO, REQUIRED_MM, saturates, wind, type Coil, type Layer,
} from '../../src/games/transformer-design/physics.ts'
import {
  ARRANGE, foilAtGap, INSULATE, inspect, layers, orders, passes, plain, TURNS, type Design, type Task,
} from '../../src/games/transformer-design/tasks.ts'

type Stack = { order: string; paper: number; foil: number; leakage: number; eddy?: number }
type Reference = { fringe: { order: string; foil: number; eddy: number }[]; ladder: Stack[]; plane: Stack[]; strand: number; llc: { primary: number; secondary: number; volts: number; swing: number } }
const ref: Reference = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const HENRY = 125e-6
const heatOf = (coil: Coil, layer: Layer) => coil.slices.filter((s) => s.layer === layer).reduce((sum, s) => sum + s.watts, 0)
const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got / want - 1) <= share, `${what}: got ${got}, reference ${want}`)

/** The diameter that gives a round bundle as much copper as one turn of a litz layer. */
const bundle = (turns: number) => Math.sqrt((4 * 0.4 * litz(turns) * CORE.window.height) / RATIO / (0.5 * Math.PI))
const evenLoss = (turns: number, henry = HENRY) => primaryAmps(henry) ** 2 * windingOhms(CORE, RATIO * turns, bundle(turns), 100)

for (const [i, r] of ref.ladder.entries())
  test(`${r.order} with ${r.paper.toFixed(1)} mm matches ngspice and the field solver`, () => {
    const coil = wind(layers(r.order), r.paper, HENRY)
    near(heatOf(coil, 's'), r.foil, 0.005, 'foil loss, ngspice')
    near(coil.leakage, r.leakage, 0.02, 'leakage, ngspice')
    const flat = ref.plane[i]
    // Bare margins let the field spread. More layers in a row make a taller hill and a larger error.
    const tall = r.order.length > 8
    near(heatOf(coil, 's'), flat.foil, tall ? 0.23 : 0.16, 'foil loss, two dimensions')
    near(coil.leakage, flat.leakage, 0.17, 'leakage, two dimensions')
    const eddy = heatOf(coil, 'p') - evenLoss(r.order.length / 2)
    assert.ok(Math.abs(eddy - flat.eddy!) < 0.06 * (heatOf(coil, 'p') + heatOf(coil, 's')), `eddy loss in the litz: ${eddy} against ${flat.eddy}`)
  })

test('the strand formula matches a field solution of one strand', () => near(ref.strand, 1, 0.01, 'strand'))

test('the litz agrees with the shared magnetics formula, one section at a time', () => {
  // The game leaves the magnetising current out of the field, so it is switched off here.
  const NONE = 1
  // `section` is the number of primary layers between zero field and the top of the hill.
  for (const [order, section] of [['pppsss', 3], ['ppsssspp', 2], ['pssppssp', 1]] as const) {
    const turns = order.length / 2
    near(heatOf(wind(layers(order), 0.4, NONE), 'p'), evenLoss(turns, NONE) * acFactor(CORE, RATIO * section, bundle(turns), FREQ, 100), 0.03, order)
  }
})

test('currents and volt-seconds match the converter in ngspice', () => {
  near(primaryAmps(HENRY), ref.llc.primary, 0.07, 'primary current')
  near(peakFlux(3) * 2 * 3 * CORE.area, ref.llc.swing * 2, 0.03, 'volt-seconds')
})

test('flux does not depend on the gap, and only one turn saturates', () => {
  assert.deepEqual([1, 2, 3, 4].map(saturates), [true, false, false, false])
  for (const turns of [2, 3, 4]) near(magnetizing(turns, gapFor(turns, HENRY)), HENRY, 0.001, 'gap')
})

const TASKS: [string, Task][] = [...TURNS, ...ARRANGE, ...INSULATE].map((t, i) => [`task ${i + 1}`, t])
const PAPERS = Array.from({ length: 12 }, (_, i) => (i + 1) / 10)

test('insulation without margin never passes and is always looked at first', () => {
  for (const [name, task] of TASKS)
    for (const turns of [1, 2, 3, 4])
      for (const order of orders(turns))
        for (const paper of PAPERS.filter((p) => p < DESIGN_MM)) {
          const design = { ...task.start, order, paper }
          assert.equal(inspect(design, task).find((c) => c.fault)?.fault, paper < REQUIRED_MM ? 'thin' : 'slim', `${name} ${order.join('')} ${paper}`)
        }
})

/** Everything the controls of a task can reach. */
function reachable(task: Task): Design[] {
  const { start, controls } = task
  let all: Design[] = [start]
  if (controls.includes('turns')) all = [1, 2, 3, 4].map((n) => ({ ...start, order: plain(n), gap: gapFor(n, HENRY) }))
  if (controls.includes('gap')) all = Array.from({ length: 28 }, (_, i) => ({ ...start, gap: 0.3 + i / 10 }))
  if (controls.includes('order')) all = orders(start.order.length / 2).map((order) => ({ ...start, order }))
  if (controls.includes('paper')) all = all.flatMap((d) => PAPERS.map((paper) => ({ ...d, paper })))
  return all
}

for (const [name, task] of TASKS)
  test(`${name} starts wrong and has a few right answers`, () => {
    assert.ok(!passes(task.start, task))
    const all = reachable(task)
    const right = all.filter((d) => passes(d, task))
    assert.ok(right.length > 0 && right.length <= all.length / 2, `${right.length} of ${all.length}`)
  })

test('the third round: full insulation does not fit without a new arrangement', () => {
  const [first, second] = INSULATE
  assert.equal(inspect({ ...first.start, paper: DESIGN_MM }, first).find((c) => c.fault)?.fault, 'full')
  assert.ok(passes({ ...first.start, order: layers('pssppssp'), paper: DESIGN_MM }, first))
  // Better margins win too, not only the least allowed.
  assert.ok(passes({ ...first.start, order: layers('ppssspps'), paper: 0.7 }, first))
  // Thicker insulation adds the leakage that is missing.
  const mixed = { ...second.start, order: layers('pppsspss') }
  assert.equal(inspect({ ...mixed, paper: DESIGN_MM }, second).find((c) => c.fault)?.fault, 'leakLow')
  assert.ok(passes({ ...mixed, paper: 0.6 }, second))
})

test('foil next to the air gap never passes, because the field solver finds it far too hot', () => {
  const swapped = (order: string) => order.replace(/./g, (l) => (l === 'p' ? 's' : 'p'))
  const added = new Map(ref.fringe.map((r) => [r.order, r.foil + r.eddy]))
  for (const [order, watts] of added) if (order[0] === 's') assert.ok(watts > 20 && watts > added.get(swapped(order))! + 8, `${order}: ${watts} W`)
  for (const [name, task] of TASKS)
    for (const design of reachable(task)) {
      if (passes(design, task)) assert.ok(!foilAtGap(design) && (!task.controls.includes('order') || added.has(design.order.join(''))), `${name} ${design.order.join('')}`)
    }
})

test('every hint can come up', () => {
  const seen = new Set(TASKS.flatMap(([, task]) => reachable(task).map((d) => inspect(d, task).find((c) => c.fault)?.fault)))
  for (const fault of ['thin', 'slim', 'full', 'saturated', 'core', 'copper', 'beside', 'gapSmall', 'gapLarge', 'leakLow', 'leakHigh'] as const) assert.ok(seen.has(fault), fault)
})
