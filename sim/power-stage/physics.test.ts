import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { curveOf, cycleOf, rectified, loadAmps } from '../../src/games/llc/cycle.ts'
import { neededGain, SOFT_VOLTS, TANK, TURNS, VOUT } from '../../src/games/llc/physics.ts'
import { edgeOf, HIGH, LOW, steer, voltsAt } from '../../src/games/llc/tasks.ts'
import { adviceFor, failureOf, kilo, ROOM, wanted, type Knob } from '../../src/games/power-stage/cards.ts'
import {
  BOTH_JOBS, CHIP, COIL_JOBS, COIL_RATIO, crossed, FIRST_LM, FIRST_RATIO, HENRYS, idleAmps, LEG_OF, NATURAL, outcomeOf, plain,
  RATIOS, summitOf, TURN_JOBS, type Design, type Job, type Leg, type Outcome, type Trouble,
} from '../../src/games/power-stage/tasks.ts'

type Params = { vbus: number; lr: number; cr: number; lm: number; load: number; f: number }
type Period = { ratio: number; params: Params; volts: number; ns: number[]; ir: number[]; im: number[]; a: number[]; b: number[] }
const ref: { periods: Period[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

for (const { ratio, params: p, volts, ns, ir, im, a, b } of ref.periods)
  test(`one period matches ngspice: ${ratio} : 1, ${Math.round(p.lm * 1e6)} µH, ${p.vbus} V, load ${p.load}, ${p.f / 1e3} kHz`, () => {
    const cycle = cycleOf({ ...p, ratio })
    const peak = Math.max(...ir.map(Math.abs))
    assert.ok(Math.abs(cycle.volts - volts) < 1.2, `output ${cycle.volts}, ngspice ${volts}`)
    ns.forEach((t, i) => {
      const now = cycle.at(t * 1e-9)
      assert.ok(Math.abs(now.ir - ir[i]) < Math.max(1.1, 0.07 * peak), `coil ${now.ir} A at ${t} ns, ngspice ${ir[i]}`)
      assert.ok(Math.abs(now.im - im[i]) < 1.1, `magnetising ${now.im} A at ${t} ns, ngspice ${im[i]}`)
      for (const theirs of [a[i], p.vbus - b[i]])
        assert.ok(Math.abs(now.low - theirs) < 18, `switch ${now.low} V at ${t} ns, ngspice ${theirs}`)
    })
  })

const ratios = Array.from({ length: (RATIOS[1] - RATIOS[0]) * 2 + 1 }, (_, i) => RATIOS[0] + i / 2)
/** Every position of the slider for the coil. */
const coils = Array.from({ length: 121 }, (_, i) => HENRYS[0] * (HENRYS[1] / HENRYS[0]) ** (i / 120))
const known = new Map<string, Outcome>()
const play = (d: Design, job: Job) => {
  const key = JSON.stringify([d, job])
  const found = known.get(key) ?? outcomeOf(d, job)
  known.set(key, found)
  return found
}
const wins = (designs: Design[], job: Job) => designs.filter((d) => !play(d, job).trouble)
const turned = ratios.map((ratio) => ({ ratio, lm: TANK.lm }))
const coiled = coils.map((lm) => ({ ratio: COIL_RATIO, lm }))
/** Every second position of the coil, with all turns. */
const both = ratios.flatMap((ratio) => coils.filter((_, i) => i % 2 === 0).map((lm) => ({ ratio, lm })))
const day = (o: Outcome) => o.day.f / NATURAL

test('what goes to the right on average is what the load takes, with other turns too', () => {
  for (const ratio of [6.5, 8, 11]) {
    const s = plain(ratio)
    const cycle = cycleOf(s)
    let sum = 0
    for (let i = 0; i < 4000; i++) sum += rectified(cycle.at(i / 4000 / s.f), ratio)
    assert.ok(Math.abs(sum / 4000 / loadAmps(s, cycle.volts) - 1) < 0.03, `${ratio}: ${sum / 4000} A`)
  }
})

test('without `lm` and `ratio` the parts are those of level 9', () => {
  const s = { vbus: 400, load: 1, f: 110e3, cr: TANK.cr }
  assert.deepEqual(cycleOf(s).at(1e-6), cycleOf({ ...s, lm: TANK.lm, ratio: TURNS }).at(1e-6))
  assert.equal(curveOf(s), curveOf({ ...s, lm: TANK.lm, ratio: TURNS }))
})

test('round 1, without the chip: fewer turns give more, and the right number is about 400 ÷ 48', () => {
  const volts = ratios.map((r) => voltsAt(plain(r)))
  volts.slice(1).forEach((v, i) => assert.ok(v < volts[i]))
  assert.ok(voltsAt(plain(FIRST_RATIO)) < 40)
  const good = ratios.filter((r) => voltsAt(plain(r)) >= LOW && voltsAt(plain(r)) <= HIGH)
  assert.ok(good.length >= 2)
  for (const r of good) assert.ok(Math.abs(r - wanted(400)) < 0.5)
  for (const job of TURN_JOBS) for (const ratio of good) assert.ok(play({ ratio, lm: TANK.lm }, job).trouble, `${ratio} still solves ${job.day} V`)
})

TURN_JOBS.forEach((job) =>
  test(`round 1, with the chip, ${job.day} V: too few and too many turns both fail, and a normal day ends up near resonance`, () => {
    const good = wins(turned, job)
    assert.ok(good.length >= 2)
    for (const d of good) {
      assert.ok(Math.abs(d.ratio - wanted(job.day)) < 0.8)
      assert.ok(Math.abs(day(play(d, job)) - 1) < 0.2, `${day(play(d, job))}`)
    }
    assert.equal(play(turned[0], job).trouble, 'high')
    assert.equal(play(turned[turned.length - 1], job).trouble, 'near')
  }))

test('round 2: a smaller coil raises the summit and sends more current round for nothing', () => {
  const job = COIL_JOBS[0][0]
  const steps = [60, 90, 130, 180, 250, 350].map((l) => play({ ratio: COIL_RATIO, lm: l * 1e-6 }, job))
  steps.slice(1).forEach((o, i) => {
    assert.ok(summitOf(o.outage) < summitOf(steps[i].outage))
    assert.ok(idleAmps(o.day) < idleAmps(steps[i].day))
  })
})

COIL_JOBS.flat().forEach((job) =>
  test(`round 2, ${job.outage} V: too large and too small both fail, and there is room in between`, () => {
    const good = wins(coiled, job)
    assert.ok(good.length >= 12, `${good.length} of 121`)
    assert.equal(play(coiled[0], job).trouble, 'hot')
    assert.ok(['over', 'near'].includes(play(coiled[120], job).trouble!))
    for (const o of coiled.map((d) => play(d, job)).filter((x) => x.trouble === 'over')) assert.ok(!crossed(o.outage), 'here it is only heat')
  }))

test('round 2 does not start solved, and the first answer does not solve the second machine', () => {
  for (const job of COIL_JOBS[0]) {
    assert.equal(play({ ratio: COIL_RATIO, lm: FIRST_LM }, job).trouble, 'over')
    for (const next of COIL_JOBS[1]) for (const d of wins(coiled, job)) assert.equal(play(d, next).trouble, 'hot')
  }
})

BOTH_JOBS.flat().forEach((job) =>
  test(`round 3, ${job.day} and ${job.outage} V: there are answers, all with turns near bus over output`, () => {
    const good = wins(both, job)
    assert.ok(good.length >= 12, `${good.length} of ${both.length}`)
    assert.ok(new Set(good.map((d) => d.ratio)).size >= 2)
    for (const d of good) assert.ok(Math.abs(d.ratio - wanted(job.day)) < 1.3, `${d.ratio}`)
  }))

test('round 3: the chip could still fall into the danger zone with every answer, so the last card says where its lowest frequency belongs', () => {
  for (const job of BOTH_JOBS.flat()) for (const d of wins(both, job)) assert.ok(play(d, job).edge > CHIP.fMin && play(d, job).edge < play(d, job).outage.f)
})

test('the worked example on the page', () => {
  const [bus, outage] = [400, 268]
  assert.equal(Math.round((bus / VOUT) * 10) / 10, 8.3)
  assert.equal((neededGain(outage, 8)).toFixed(2), '1.43')
  assert.equal((neededGain(bus, 8)).toFixed(2), '0.96')
  assert.equal(((8 * VOUT) / (4 * 9 * 100e3) * 1e6).toFixed(0), '107')
  const lm = 110e-6
  assert.equal(((8 * VOUT) / (4 * lm * NATURAL)).toFixed(1), '8.7')
  assert.equal((1 / ((2 * Math.PI * 100e3) ** 2 * 25e-6) * 1e9).toFixed(0), '101')
  assert.equal((NATURAL / 1e3).toFixed(0), '101')
  const o = play({ ratio: 8, lm }, { day: bus, outage, idle: 9 })
  assert.equal(o.trouble, undefined)
  assert.equal(idleAmps(o.day).toFixed(1), '8.1')
  assert.equal(((summitOf(o.outage) * 8) / outage).toFixed(2), '1.95')
  assert.deepEqual([o.outage.f, o.day.f, o.edge].map(kilo), ['66', '108', '56'])
  assert.equal(Math.floor((o.outage.f / o.edge - 1) * 100), 18)
})

test('the last card: of 12 % to 13 % to spare, a fifth more load leaves 1 % to 7 %', () => {
  const spare: number[] = []
  for (const { designs, jobs } of RUNS)
    for (const job of jobs)
      for (const d of wins(designs, job)) {
        const { outage, edge } = play(d, job)
        if (outage.f / edge >= 1.13) continue
        // The curves for exactly 8:1 stop at full load.
        const world = { vbus: job.outage, load: 1.2, cr: TANK.cr, lm: d.lm, ratio: d.ratio + 1e-9 }
        spare.push(Math.floor((steer(world, world, CHIP) / edgeOf(world) - 1) * 100))
      }
  assert.ok(spare.length >= 10)
  for (const left of spare) assert.ok(left >= 1 && left <= 7, `${left} %`)
})

test('round 3: no answer to one machine solves the next', () => {
  for (const job of COIL_JOBS[1]) for (const next of BOTH_JOBS[0]) for (const d of wins(coiled, job)) assert.ok(play(d, next).trouble)
  for (const job of BOTH_JOBS[0]) for (const next of BOTH_JOBS[1]) for (const d of wins(both, job)) assert.ok(play(d, next).trouble)
})

/** Everything a player can hand in, with the knobs of that round. */
const RUNS: { designs: Design[]; jobs: Job[]; knobs: Knob[] }[] = [
  { designs: turned, jobs: TURN_JOBS, knobs: ['ratio'] },
  { designs: coiled, jobs: COIL_JOBS.flat(), knobs: ['lm'] },
  { designs: both, jobs: BOTH_JOBS.flat(), knobs: ['ratio', 'lm'] },
]
const every = (look: (o: Outcome & { trouble: Trouble }, d: Design, job: Job, knobs: Knob[]) => void) => {
  for (const { designs, jobs, knobs } of RUNS)
    for (const job of jobs)
      for (const d of designs) {
        const o = play(d, job)
        if (o.trouble) look({ ...o, trouble: o.trouble }, d, job, knobs)
      }
}

test('every loss says what really goes wrong, on the condition that is on the screen', () => {
  const seen = new Set<string>()
  every((o, d, job, knobs) => {
    const { title, hint } = failureOf(o.trouble, o, d, job, knobs)
    seen.add(title)
    const left = Object.fromEntries((['outage', 'day', 'night'] as Leg[]).map((leg) => [leg, cycleOf(o[leg]).left]))
    assert.equal(title.includes('炸'), o.trouble === 'over' && crossed(o.outage), `${d.ratio} : 1, ${d.lm}: ${title}`)
    if (o.trouble === 'over') assert.ok(left.outage > SOFT_VOLTS)
    else if (o.trouble !== 'low' || o.outage.f >= o.edge) assert.ok(left.outage <= SOFT_VOLTS, `${d.ratio} : 1, ${d.lm}: ${left.outage} V left in the outage, and the card says ${title}`)
    if (o.trouble === 'weak') assert.ok(left.night > SOFT_VOLTS)
    assert.ok(o.trouble !== 'weak' || LEG_OF.weak === 'night')
    assert.ok(/一点|几圈/.test(hint))
  })
  assert.deepEqual([...seen].sort(), ['停电时离危险区太近', '山太矮，电压没拉到 0', '电压没拉到 0', '平时太费电', '深夜输出太高', '深夜电压拉不到 0', '翻过山顶，管子炸了', '输出撑不住，基站断电'].sort())
})

test('no card shows the same number for the limit and for what missed it', () => {
  every((o, d, job, knobs) => {
    const { hint } = failureOf(o.trouble, o, d, job, knobs)
    const at = (pattern: RegExp) => pattern.exec(hint)?.slice(1)
    const line = at(/低于 ([\d.]+) kHz 就危险，芯片却降到了 ([\d.]+) kHz/)
    if (line) assert.ok(Number(line[0]) > Number(line[1]), hint)
    const near = at(/只高出 (\d+)%/)
    if (near) assert.ok(Number(near[0]) < ROOM, hint)
    const idle = at(/平时有 ([\d.]+) A/)
    if (idle) assert.ok(Number(idle[0]) > job.idle!, hint)
    const high = at(/输出还有 ([\d.]+) V/)
    if (high) assert.ok(Number(high[0]) > HIGH, hint)
    const low = at(/输出(?:还是)?只有 ([\d.]+) V/)
    if (low) assert.ok(Number(low[0]) < LOW, hint)
  })
})

test('whoever does what the cards say gets there', () => {
  for (const { designs, jobs, knobs } of RUNS)
    for (const job of jobs)
      for (const start of designs) {
        let [r, c] = [ratios.indexOf(start.ratio), coils.indexOf(start.lm)]
        const now = () => ({ ratio: ratios[r], lm: knobs.includes('lm') ? coils[c] : start.lm })
        let steps = 0
        for (let o = play(now(), job); o.trouble; o = play(now(), job)) {
          assert.ok(++steps < 90, `from ${start.ratio} : 1, ${start.lm * 1e6} µH, ${job.day} V: stuck at ${JSON.stringify(now())}, ${o.trouble}`)
          const { knob, way } = adviceFor(o.trouble, now(), job, knobs)
          const by = way === 'more' ? 1 : -1
          if (knob === 'ratio') r = Math.max(0, Math.min(ratios.length - 1, r + by))
          else c = Math.max(0, Math.min(120, c + 2 * by))
        }
      }
})

test('a deeper outage needs a smaller coil, so more current runs round on every normal day', () => {
  const least = (outage: number) => {
    const job = { day: 400, outage }
    return Math.min(...wins(coiled, job).map((d) => idleAmps(play(d, job).day)))
  }
  const amps = [330, 300, 280, 260].map(least)
  amps.slice(1).forEach((a, i) => assert.ok(a > amps[i], `${amps}`))
})
