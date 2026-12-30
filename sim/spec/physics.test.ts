import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  ampsAt, CONTRACT, EFFICIENCY, judge, lossOf, mainsAt, NIGHT, peakAmps, POWER, powerAt, priceOf, RANGE, RUSH, SOCKET, SOCKET_GOAL, VOLTAGE, VOLT_SPARE, WISH, within,
  type Spec, type Task,
} from '../../src/games/spec/physics.ts'

type Run = { volts: number; knee: number; efficiency: number; amps: number; watts: number; powerFactor: number }
const reference: Run[] = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a - b) <= share * b, `${what}: ${a.toFixed(2)} against ${b.toFixed(2)}`)

for (const run of reference) {
  test(`${run.volts} V, full power from ${run.knee} V, ${run.efficiency} %`, () => {
    const watts = powerAt(run.volts, run.knee)
    near(watts, run.watts, 0.01, 'output')
    near(ampsAt(run.volts, watts, run.efficiency), run.amps, 0.01, 'current')
    assert.ok(Math.abs(run.powerFactor - 0.99) < 0.005)
  })
}

const steps = ([from, to, by]: readonly [number, number, number]) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by)
const choices = (task: Task): Spec[] =>
  steps(RANGE.efficiency).filter((e) => !task.given?.efficiency || e === task.given.efficiency)
    .flatMap((efficiency) => (task.evening ? steps(RANGE.knee) : [WISH.knee]).map((knee) => ({ efficiency, knee })))

const tasks: [string, Task][] = [['efficiency', EFFICIENCY], ['voltage', VOLTAGE], ['contract', CONTRACT]].flatMap(([name, list]) => (list as Task[]).map((t, i) => [`${name} ${i}`, t] as [string, Task]))
for (const [name, task] of tasks) {
  test(`${name}: the wish list fails, a sound choice exists, and only sound ones pass`, () => {
    assert.ok(['price', 'socket'].includes(judge({ ...WISH, ...task.given }, task).verdict))
    const good = choices(task).filter((spec) => judge(spec, task).verdict === 'good')
    assert.ok(good.length >= (task.evening ? 3 : 2), `${good.length} ways`)
    for (const spec of good) {
      assert.ok(priceOf(spec.efficiency) <= task.coins)
      assert.ok(lossOf(spec.efficiency) <= task.cooling * 0.95)
      if (!task.evening) continue
      assert.ok(peakAmps(spec) <= SOCKET_GOAL)
      assert.ok(VOLT_SPARE >= 3 && spec.knee <= task.evening.rush - VOLT_SPARE)
      for (let t = 0; t <= 1; t += 0.001) {
        const volts = mainsAt(task.evening, t)
        assert.ok(ampsAt(volts, powerAt(volts, spec.knee), spec.efficiency) <= SOCKET_GOAL)
        if (within(t, RUSH)) assert.equal(powerAt(volts, spec.knee), POWER)
      }
    }
  })
}

test('the evening dips where the board says it does', () => {
  for (const { evening } of [...VOLTAGE, ...CONTRACT]) {
    const during = (part: readonly [number, number]) => Math.min(...Array.from({ length: 1001 }, (_, i) => i / 1000).filter((t) => within(t, part)).map((t) => mainsAt(evening!, t)))
    assert.ok(Math.abs(during(RUSH) - evening!.rush) < 0.1 && Math.abs(during(NIGHT) - evening!.night) < 0.1)
  }
})

test('the numbers on the page', () => {
  assert.ok(Math.round(POWER / (0.98 * 0.97) - POWER) === 156)
  const llc = POWER / 0.97 - POWER
  assert.equal(Math.round(llc), 93)
  assert.equal(Math.round((POWER + llc) / 0.98 - POWER - llc), 63)
  assert.ok(Math.abs(POWER / (0.95 * 0.99 * SOCKET) - 199.4) < 0.1)
  assert.equal(ampsAt(180, POWER, 95).toFixed(1), '17.7')
  assert.ok(peakAmps({ efficiency: 95, knee: 206 }) <= SOCKET_GOAL && peakAmps({ efficiency: 95, knee: 205 }) > SOCKET_GOAL)
})
