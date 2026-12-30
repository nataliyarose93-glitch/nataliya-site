import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ampsText, CHOICES, efficiencyAt, EXAMPLE_POWER, exampleInputRange, heatText, LIMITS, LOW_MAINS, MAINS, mainsNote, planAt, POWERS, powerText, PRESETS, snapPower, whyOf,
} from '../../src/data/power.ts'
import { EXAMPLE, EXAMPLE_SPECS } from '../../src/data/example.ts'
import { SUPPLY_BLOCKS, supplyAt } from '../../src/data/supply.ts'
import { EFFICIENCY, MAINS as LEVEL_MAINS, SOCKET } from '../../src/games/pfc/physics.ts'

const near = (a: number, b: number, within: number) => assert.ok(Math.abs(a - b) <= within, `${a} against ${b}`)
/** The slider stops on both sides of a limit in W. */
const around = (limit: number) => {
  const below = POWERS.filter((w) => w <= limit).at(-1)!
  const above = POWERS.find((w) => w > limit)!
  return [planAt(below), planAt(above)] as const
}
const plans = POWERS.map(planAt)

test('3 kW agrees with the levels', () => {
  const plan = planAt(3000)
  assert.equal(MAINS, LEVEL_MAINS)
  assert.equal(LIMITS.socket16, SOCKET)
  assert.equal(efficiencyAt(3000), EFFICIENCY)
  assert.equal(ampsText(plan.inputAmps), '14.5 A')
  assert.equal(ampsText(plan.outputAmps), '62.5 A')
  assert.equal(plan.phases, 2)
  assert.equal(plan.topology, 'full')
  assert.equal(plan.modules, 1)
  assert.equal(plan.mains, 'dedicated')
  near(plan.heat, 158, 1)
  assert.match(mainsNote(plan), /接近 16 A，电压偏低时要少输出.*电工/)
  assert.match(mainsNote(planAt(4000)), /^超过了 16 A/)
  for (const w of [1500, 1800]) assert.match(mainsNote(planAt(w)), /^10 A 插座余量不多.*电工/)
  for (const w of [1900, 2000]) assert.match(mainsNote(planAt(w)), /^电压偏低时会超过 10 A.*电工/)
  assert.match(mainsNote(planAt(2900)), /^普通墙插只有 10 A，不够.*电工/)
  for (const w of [1900, 2900]) assert.match(mainsNote(planAt(w)), /别用插线板或转换插头/)
  assert.match(mainsNote(planAt(6000)), /电工.*不能分开插三个插座/)
  assert.match(whyOf(planAt(6000)), /相线和零线之间，每台还是 220 V/)
})

test('the example keeps its socket current down by giving less at low voltage', () => {
  assert.equal(powerText(EXAMPLE_POWER), EXAMPLE.power)
  assert.ok(EXAMPLE_SPECS.some((s) => s.label === '输入电压范围'), 'the home page looks this label up')
  const range = exampleInputRange()
  if (!range) return // Not settled in `example.ts` yet, so the home page leaves it out.
  const knee = Number(range.match(/(\d+) V 以上/)?.[1])
  const amps = EXAMPLE_POWER / (EFFICIENCY * knee * 0.99)
  assert.ok(amps > 15 && amps <= 15.5, `${amps} A at ${knee} V`)
})

test('smallest and largest', () => {
  const small = planAt(100)
  assert.deepEqual(
    [small.mains, small.topology, small.switches, small.phases, small.modules, small.diodes, small.fan],
    ['socket10', 'flyback', 1, 1, 1, true, false],
  )
  assert.equal(ampsText(small.inputAmps), '0.5 A')
  assert.equal(ampsText(small.outputAmps), '2.1 A')
  assert.equal(heatText(small.heat), '11 W')

  const large = planAt(10000)
  assert.deepEqual(
    [large.mains, large.topology, large.switches, large.phases, large.modules, large.diodes, large.fan],
    ['three', 'full', 4, 2, 3, false, true],
  )
  assert.equal(ampsText(large.inputAmps), '16.1 A')
  assert.equal(ampsText(large.outputAmps), '208 A')
  assert.equal(ampsText(large.moduleAmps), '69.4 A')
  assert.equal(heatText(large.heat), '530 W')
})

test('each limit changes the plan exactly where it stands', () => {
  const [flyback, half] = around(LIMITS.flyback)
  assert.deepEqual([flyback.watts, flyback.topology, half.topology], [150, 'flyback', 'half'])
  const [half2, full] = around(LIMITS.halfBridge)
  assert.deepEqual([half2.watts, half2.topology, full.topology], [1000, 'half', 'full'])
  const [one, two] = around(LIMITS.onePhase)
  assert.deepEqual([one.watts, one.phases, two.phases], [1500, 1, 2])
  const [single, pair] = around(LIMITS.oneModule)
  assert.deepEqual([single.watts, single.modules, pair.modules], [4000, 1, 2])
  const [still, blown] = around(LIMITS.noFan)
  assert.deepEqual([still.watts, still.fan, blown.fan], [250, false, true])
  const [diode, sync] = around(LIMITS.diodes * 48)
  assert.deepEqual([diode.watts, diode.diodes, sync.diodes], [240, true, false])
})

test('the socket is judged at the lowest mains voltage', () => {
  assert.equal(LOW_MAINS, 198)
  for (const plan of plans) {
    const lines = plan.mains === 'three' ? 3 : 1
    const worst = plan.inputAmps * lines * (MAINS / LOW_MAINS)
    if (plan.mains === 'socket10') assert.ok(worst <= 10)
    if (plan.mains === 'socket16') assert.ok(worst > 10 && worst <= 16)
    if (plan.mains === 'dedicated') assert.ok(worst > 16 && worst <= 32)
    if (plan.mains === 'three') assert.ok(worst > 32 && worst / 3 < 20)
  }
  const first = (mains: string) => plans.find((p) => p.mains === mains)!.watts
  assert.deepEqual([first('socket16'), first('dedicated'), first('three')], [1900, 3000, 6000])
})

test('a bigger supply never gets simpler or lighter', () => {
  const order = ['socket10', 'socket16', 'dedicated', 'three']
  plans.slice(1).forEach((plan, i) => {
    const before = plans[i]
    assert.ok(plan.outputAmps > before.outputAmps)
    assert.ok(plan.heat > before.heat, `heat at ${plan.watts} W`)
    assert.ok(order.indexOf(plan.mains) >= order.indexOf(before.mains))
    assert.ok(plan.modules >= before.modules)
    assert.ok(plan.switches >= before.switches)
    assert.ok(plan.phases >= before.phases)
    assert.ok(plan.watts / plan.modules <= LIMITS.oneModule)
    // Three-phase mains: one equal module on each line, or the lines would not be balanced.
    assert.equal(plan.mains === 'three', plan.modules === 3)
  })
})

test('every block stays on the map, so no star goes missing', () => {
  const ids = SUPPLY_BLOCKS.map((b) => b.id).toSorted()
  for (const plan of [null, ...plans]) {
    const blocks = supplyAt(plan)
    assert.equal(blocks.filter((b) => b.zone !== 'support').length, 6)
    assert.deepEqual(blocks.map((b) => b.id).toSorted(), ids)
    assert.equal(blocks.some((b) => b.spare), plan?.topology === 'flyback')
    if (plan) assert.ok(whyOf(plan).length > 10)
  }
})

test('nothing about 3 kW shows before a power is picked', () => {
  assert.doesNotMatch(supplyAt(null).map((b) => b.name + b.role).join(), /kW|\d A|LLC|[一两四]/)
})

test('the slider and what it remembers', () => {
  assert.equal(POWERS[0], 100)
  assert.equal(POWERS.at(-1), 10000)
  assert.deepEqual(POWERS, POWERS.toSorted((a, b) => a - b))
  assert.equal(new Set(POWERS).size, POWERS.length)
  for (const { watts } of PRESETS) assert.ok(POWERS.includes(watts))
  for (const bad of [null, undefined, 'x', '3000', NaN, Infinity, {}]) assert.equal(snapPower(bad), null)
  assert.deepEqual([snapPower(-5), snapPower(1e9), snapPower(3333), snapPower(750)], [100, 10000, 3300, 750])
  assert.deepEqual([powerText(100), powerText(975), powerText(1000), powerText(5250)], ['100 W', '975 W', '1 kW', '5.25 kW'])
})

test('every choice says where it comes from', () => {
  for (const c of CHOICES) {
    assert.ok(c.why && c.range && c.sources.length > 0, c.name)
    for (const s of c.sources) assert.match(s.url, /^https:\/\//)
  }
})
