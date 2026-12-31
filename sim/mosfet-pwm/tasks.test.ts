import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanEntry, numberIn } from '../../src/games/kit/numbers.ts'
import { type Judgement, type Problem } from '../../src/games/kit/problem.ts'
import { celsius, DUTY, FASTEST, HOT, onTime, ripple, SLOWEST, troubleOf } from '../../src/games/mosfet-pwm/physics.ts'
import {
  CLIMB, climbSpeed, DESIGN, designSite, HEAT, heatSite, type Climb, type Design, type Heat,
} from '../../src/games/mosfet-pwm/tasks.ts'

/* The answers here are worked out from the given numbers alone, as a player does, not with the game's own functions. */
const climb = ({ coil, micros }: Climb) => ((12 - 5) * micros) / coil
const speed = ({ most, hold, cycle }: Heat) => (most - hold) / cycle
const design = ({ coil, limit }: Design) => {
  const on = (limit * coil) / (12 - 5)
  return { on, speed: 1000 / ((on / 5) * 12) }
}

const kind = (j: Judgement) => j.kind
const decimals = (v: number, n: number) => Number(v.toFixed(n))

test('a value worked out with the formula always passes, rounded or not', () => {
  for (const t of CLIMB.tasks) for (const v of [climb(t), decimals(climb(t), 2)]) assert.equal(kind(CLIMB.judge(t, { climb: v })), 'right', JSON.stringify([t, v]))
  for (const t of HEAT.tasks) assert.equal(kind(HEAT.judge(t, { speed: speed(t) })), 'right', JSON.stringify(t))
  for (const t of DESIGN.tasks) {
    const { on, speed: f } = design(t)
    // Exact, up to whole kHz, to ten, or with a tenth of margin. The usual rounding too.
    for (const v of [f, Math.ceil(f), Math.round(f), Math.ceil(f / 10) * 10, f * 1.1])
      assert.equal(kind(DESIGN.judge(t, { on: decimals(on, 2), speed: v })), 'right', JSON.stringify([t, v]))
  }
})

test('what is judged is what the circuit does', () => {
  for (const t of CLIMB.tasks) {
    const f = climbSpeed(t)
    assert.ok(f > SLOWEST && f < FASTEST)
    assert.ok(Math.abs(onTime(f) * 1e6 - t.micros) < 1e-9)
    assert.ok(Math.abs(ripple(f, t.coil * 1e-6) - climb(t)) < 1e-9)
  }
  for (const t of HEAT.tasks) {
    assert.ok(Math.abs(celsius(speed(t) * 1e3, heatSite(t)) - HOT) < 1e-9)
    assert.ok(ripple(speed(t) * 1e3, heatSite(t).henries) < 0.52, 'the ripple does not get in the way')
  }
  for (const t of DESIGN.tasks) {
    const f = design(t).speed * 1e3
    assert.ok(Math.abs(ripple(f, t.coil * 1e-6) - t.limit) < 1e-9)
    assert.equal(troubleOf(f, designSite(t)), undefined)
    assert.equal(troubleOf(f * 1.2, designSite(t)), undefined, 'room for some margin')
    assert.equal(troubleOf(f * 1.45, designSite(t)), 'hot', 'and heat still sets an end to it')
    assert.equal(troubleOf(f * 0.95, designSite(t)), 'ripple')
  }
})

const wrong = (j: Judgement, title: RegExp, ask?: string) => {
  assert.equal(j.kind, 'wrong')
  if (j.kind !== 'wrong') return
  assert.match(j.title, title)
  if (ask) assert.equal(j.ask, ask)
}

test('every usual slip is caught and named', () => {
  for (const t of CLIMB.tasks) {
    const { coil, micros } = t
    const say = (v: number, title: RegExp) => wrong(CLIMB.judge(t, { climb: v }), title)
    say((12 * micros) / coil, /12 V/)
    say((5 * micros) / coil, /5 V/)
    say(7 * micros, /忘了除以电感/)
    say(micros / coil, /忘了乘电压/)
    say(7 * micros * coil, /不是乘/)
    say(coil / (7 * micros), /反/)
    say(climb(t) * 1.25, /算高了/)
    say(climb(t) * 0.8, /算低了/)
    assert.equal(kind(CLIMB.judge(t, { climb: climb(t) * 1000 })), 'near')
  }
  for (const t of HEAT.tasks) {
    const { most, hold, cycle } = t
    const say = (v: number, title: RegExp) => wrong(HEAT.judge(t, { speed: v }), title)
    say(most / cycle, /忘了通着/)
    say((most + hold) / cycle, /不是加/)
    say(hold / cycle, /用成了通着/)
    say((most - hold) * cycle, /不是乘/)
    say(speed(t) * 1.1, /太快/)
    say(speed(t) * 0.9, /还能更快/)
    assert.equal(kind(HEAT.judge(t, { speed: speed(t) * 1000 })), 'near')
  }
  for (const t of DESIGN.tasks) {
    const { on, speed: f } = design(t)
    const { coil, limit } = t
    const time = (v: number, title: RegExp) => wrong(DESIGN.judge(t, { on: v, speed: 1000 / ((v / 5) * 12) }), title, 'on')
    time((limit * coil) / 12, /12 V/)
    time((limit * coil) / 5, /5 V/)
    time(coil / 7, /上限/)
    time(limit * coil * 7, /不是乘/)
    time(7 / (limit * coil), /反/)
    const fast = (v: number, title: RegExp) => wrong(DESIGN.judge(t, { on, speed: v }), title, 'speed')
    fast(1000 / on, /整个周期/)
    fast((1000 * 7) / 12 / on, /7\/12/)
    fast((1000 * 12) / 5 / on, /用反/)
    fast(f * 0.85, /太慢/)
    fast(f * 1.55, /太快/)
    assert.equal(kind(DESIGN.judge(t, { on, speed: f * 0.97 })), 'near', 'rounded the wrong way')
    assert.equal(kind(DESIGN.judge(t, { on, speed: f / 1000 })), 'near', 'in MHz')
    assert.equal(kind(DESIGN.judge(t, { on: on * 0.9, speed: f / 0.9 })), 'near', 'a safe design, but not the longest time')
    // The right speed with a time that does not belong to it is luck.
    for (const v of [0.5, 0.8, 1.2, 2]) assert.notEqual(kind(DESIGN.judge(t, { on: on * v, speed: f })), 'right')
  }
})

test('the answer of one task does not solve another', () => {
  const repeats = <T>(p: Omit<Problem<T>, 'formula'>, solve: (t: T) => Record<string, number>) => {
    for (const [i, a] of p.tasks.entries())
      for (const [j, b] of p.tasks.entries()) if (i !== j) assert.notEqual(kind(p.judge(b, solve(a))), 'right', JSON.stringify([a, b]))
  }
  repeats(CLIMB, (t) => ({ climb: climb(t) }))
  repeats(HEAT, (t) => ({ speed: speed(t) }))
  repeats(DESIGN, design)
})

test('the last line of help is a worked example with other numbers, and never the answer', () => {
  const example = <T>({ tasks, asks }: Omit<Problem<T>, 'formula'>, no: number) => {
    const lines = new Set(tasks.map((t) => asks[no].help[2](t)))
    assert.equal(lines.size, 1, 'the same for every task')
    return [...lines][0]
  }
  assert.match(example(CLIMB, 0), /12 µH，接通 2\.8 µs，就是 7 × 2\.8 ÷ 12 ≈ 1\.6 A/)
  assert.equal(((7 * 2.8) / 12).toFixed(1), '1.6')
  assert.match(example(HEAT, 0), /\(125 − 33\) mW ÷ 0\.124 µJ ≈ 742 kHz/)
  assert.equal(((125 - 33) / 0.124).toFixed(0), '742')
  assert.match(example(DESIGN, 0), /0\.5 × 12 ÷ 7 ≈ 0\.86 µs/)
  assert.equal(((0.5 * 12) / 7).toFixed(2), '0.86')
  assert.match(example(DESIGN, 1), /0\.86 ÷ 5 × 12 ≈ 2\.06 µs，1000 ÷ 2\.06 ≈ 485 kHz/)
  assert.deepEqual([((0.86 / 5) * 12).toFixed(2), (1000 / 2.06).toFixed(0)], ['2.06', '485'])
  for (const t of CLIMB.tasks) assert.equal(kind(CLIMB.judge(t, { climb: 1.6 })), 'wrong')
  for (const t of HEAT.tasks) assert.equal(kind(HEAT.judge(t, { speed: 742 })), 'wrong')
  for (const t of DESIGN.tasks) assert.notEqual(kind(DESIGN.judge(t, { on: 0.86, speed: 485 })), 'right')
})

test('a wrong answer beyond the picture says where the picture stops', () => {
  const text = (j: Judgement) => j.text
  for (const t of HEAT.tasks) {
    assert.match(text(HEAT.judge(t, { speed: 10 })), /只画到 75 kHz/)
    assert.match(text(HEAT.judge(t, { speed: 2400 })), /只画到 1200 kHz/)
    assert.doesNotMatch(text(HEAT.judge(t, { speed: speed(t) * 1.1 })), /只画到/)
  }
  for (const t of DESIGN.tasks) assert.match(text(DESIGN.judge(t, { on: t.limit * t.coil * 7, speed: 8.5 })), /只画到 75 kHz/)
})

/* —— Luck —— */

/** The same numbers on every run. */
function dice(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
/** A player who does not calculate, but types something of a sensible size, as many digits as people do. */
const guess = (roll: () => number, low: number, high: number) => Number((low * (high / low) ** roll()).toPrecision(2))

test('guessing does not get through', () => {
  const roll = dice(4)
  const chance = <T>(p: Omit<Problem<T>, 'formula'>, pick: () => Record<string, number>) => {
    let right = 0
    for (let i = 0; i < 20000; i++) if (kind(p.judge(p.tasks[i % p.tasks.length], pick())) === 'right') right++
    return right / 20000
  }
  const [a, b, c] = [
    chance(CLIMB, () => ({ climb: guess(roll, 0.1, 3) })),
    chance(HEAT, () => ({ speed: guess(roll, 100, 1000) })),
    chance(DESIGN, () => ({ on: guess(roll, 0.3, 3), speed: guess(roll, 150, 1000) })),
  ]
  assert.ok(a < 0.04 && b < 0.04 && c < 0.006, [a, b, c].join(' '))
  // Each try takes about six seconds. A level of luck alone would then take about half an hour.
  assert.ok(((1 / a + 1 / b + 1 / c) * 6) / 60 > 25, `${((1 / a + 1 / b + 1 / c) * 6) / 60} min`)
})

test('keys: full-width digits, one point, and nothing else', () => {
  for (const [typed, want] of [['０。８４', '0.84'], ['1,2', '1.2'], ['1.2.3', '1.23'], ['-5e3', '53'], ['abc', ''], ['123456789', '1234567']])
    assert.equal(cleanEntry(typed), want)
  for (const none of ['', '.', '0', '0.', '0.00']) assert.equal(numberIn(none), undefined)
  assert.equal(numberIn('.5'), 0.5)
})

test('the on-time and the cycle in the help use the duty of the circuit', () => assert.equal(DUTY, 5 / 12))
