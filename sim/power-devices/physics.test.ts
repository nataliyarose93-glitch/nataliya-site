import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DEVICES, handover, heat, type Kind } from '../../src/games/power-devices/physics.ts'
import { CUT, FASTER, judge, KINDS, MATERIAL, RANGE, type Task } from '../../src/games/power-devices/tasks.ts'

type Run = { device: Kind; ohm: number; bus: number; amps: number; dead: number; joules: number; left: number }
const ref: Run[] = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

for (const r of ref)
  test(`one handover matches ngspice: ${r.device}, ${Math.round(r.ohm * 1e3)} mOhm, ${Math.round(r.dead * 1e9)} ns`, () => {
    const ours = handover(r.device, r.ohm, r.bus, r.amps, r.dead)
    assert.ok(Math.abs(ours.left - Math.max(0, r.left)) < 0.09 * r.bus, `${ours.left} V left, ngspice ${r.left} V`)
    const off = Math.abs(ours.joules - r.joules)
    assert.ok(off < Math.max(0.4e-6, 0.15 * r.joules), `${ours.joules} J, ngspice ${r.joules} J`)
  })

/** Every resistance that wins, for one material and frequency. */
const wins = (task: Task, kind: Kind, kHz: number) => {
  const all: number[] = []
  for (let m = RANGE.milliohms.min; m <= RANGE.milliohms.max; m++) {
    const v = judge({ kind, milliohms: m, kHz }, task)
    if (!v.loss && !v.slim) all.push(m)
  }
  return all
}

test('every step starts unsolved and has room to win', () => {
  for (const task of [...CUT, ...FASTER, ...MATERIAL]) {
    const start = judge(task.start, task)
    assert.ok(start.loss || start.slim)
    const kinds = task.controls.includes('kind') ? KINDS.map((k) => k.kind) : [task.start.kind]
    const rates = task.controls.includes('kHz') ? [200, 220] : [task.start.kHz]
    assert.ok(Math.max(...kinds.flatMap((k) => rates.map((f) => wins(task, k, f).length))) >= 8)
  }
})

test('the largest chip is not the coolest', () => {
  for (const f of [100e3, 300e3]) assert.ok(heat('si', 0.02, f).total > 2 * heat('si', 0.07, f).total)
})

test('each material wins a job, and none wins them all', () => {
  const winners = MATERIAL.map((task) => KINDS.map((k) => k.kind).filter((k) => wins(task, k, task.start.kHz).length > 0))
  assert.deepEqual(winners, [['sic', 'gan'], ['si'], ['sic1200']])
})

test('650 V parts never pass on the 800 V bus', () => {
  for (const { kind } of KINDS) if (DEVICES[kind].rated === 650) assert.equal(judge({ kind, milliohms: 60, kHz: 150 }, MATERIAL[2]).loss, 'volts')
})
