import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { GATE_LIMIT, RATED, run } from '../../src/games/gate-drive/physics.ts'
import { APART, BELOW, DEPTH, GAP, judge, measure, QUIET, SPEED, type Design, type Task } from '../../src/games/gate-drive/tasks.ts'

type Run = { ohms: number; dead: number; below: number; wake: number; peak: number; bump: number; dip: number; apart: number; joules: number }
const ref: Run[] = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))
const near = (ours: number, theirs: number, by: number, what: string) => assert.ok(Math.abs(ours - theirs) < by, `${what} ${ours}, ngspice ${theirs}`)

for (const r of ref)
  test(`matches ngspice: ${r.ohms} ohm, ${Math.round(r.dead * 1e9)} ns, ${-r.below} V, threshold ${r.wake} V`, () => {
    const ours = run(r)
    near(ours.apart, r.apart, 3.5e-9, 'both shut')
    near(ours.peak, r.peak, 0.035 * r.peak, 'peak')
    // Once both conduct together, the game only says so and gives no other number.
    if (r.apart < 0) return
    near(ours.bump, r.bump, 0.1, 'bump')
    near(ours.dip, r.dip, 0.06, 'dip')
    near(ours.joules, r.joules, 12e-6, 'heat')
  })

const verdict = (d: Design, task: Task) => {
  const { result, watts } = measure(d, task)
  return { ...judge(result, watts, task, d.dead), result, watts }
}

test('every step starts unsolved', () => {
  for (const task of [...SPEED, ...APART, ...BELOW]) {
    const v = verdict(task.start, task)
    assert.ok(v.loss || v.slim)
  }
})

test('every step has several ways to win, each with its margins', () => {
  const tries: [Task, Design[]][] = [
    [SPEED[0], [9, 13, 17].map((ohms) => ({ ohms, dead: 200, below: 0 }))],
    [SPEED[1], [9, 11, 12].map((ohms) => ({ ohms, dead: 200, below: 0 }))],
    [APART[0], [90, 150, 220].map((dead) => ({ ohms: 12, dead, below: 0 }))],
    [APART[1], [[17, 130], [18, 200], [20, 150]].map(([ohms, dead]) => ({ ohms, dead, below: 0 }))],
    [BELOW[0], [2, 3.5, 5].map((below) => ({ ohms: 12, dead: 120, below }))],
    [BELOW[1], [[12, 100, 4], [11, 120, 5], [13, 100, 5]].map(([ohms, dead, below]) => ({ ohms, dead, below }))],
  ]
  for (const [task, designs] of tries)
    for (const d of designs) {
      const { loss, slim, result } = verdict(d, task)
      assert.equal(loss ?? slim, undefined, JSON.stringify(d))
      assert.ok(result.apart * 1e9 >= GAP && result.peak <= 0.8 * RATED)
      if (task.gate) assert.ok(result.bump <= task.wake - QUIET && result.dip >= GATE_LIMIT[0] + DEPTH)
    }
})

test('a hot chip is woken at 0 V, and too much negative voltage breaks the gate', () => {
  const at = (below: number) => verdict({ ohms: 12, dead: 120, below }, BELOW[0]).loss
  assert.equal(at(0), 'woken')
  assert.equal(at(3), undefined)
  assert.equal(at(7), 'pierced')
})

test('a larger resistor needs a longer dead time', () => {
  const gap = (ohms: number) => run({ ohms, dead: 90e-9, below: 0, wake: 3.4 }).apart
  assert.ok(gap(12) > gap(18) + 10e-9)
})
