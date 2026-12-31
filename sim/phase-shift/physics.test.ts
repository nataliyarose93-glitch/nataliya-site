import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  cycleOf, DROP, FULL_LOAD_OHMS, HALF, needed, NODE_CAP, RATIO, release, SERIES, shorts, STEP, type Setting,
} from '../../src/games/phase-shift/physics.ts'
import {
  DEGREES, FIRST_JOB, FROM, GAPS, held, HENRIES, HIGH, LIMIT, LOW, missOf, NEW_JOBS, NIGHTS, outcomeOf, PLENTY, restOf, SOFT_VOLTS, SPARE, turned,
} from '../../src/games/phase-shift/tasks.ts'
import { isOpen, partAt, partsOf, placeOf, timeAt } from '../../src/games/phase-shift/timeline.ts'

type Waves = Record<'ns' | 'left' | 'right' | 'i' | 'im' | 'vp' | 'out', number[]>
type Period = Waves & { params: Setting; volts: number; left_over: number; right_over: number }
const ref: { periods: Period[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

for (const p of ref.periods) {
  const { vbus, load, shift, dead, series } = p.params
  const name = `${vbus} V, load ${load}, ${(shift * 180).toFixed(0)} degrees, ${(dead * 1e9).toFixed(0)} ns, ${(series * 1e6).toFixed(0)} µH`
  test(`one period of the game matches ngspice: ${name}`, () => {
    const cycle = cycleOf(p.params)
    assert.ok(Math.abs(cycle.volts - p.volts) < 0.15, `output ${cycle.volts}, ngspice ${p.volts}`)
    assert.ok(Math.abs(cycle.leftOver - p.left_over) < 8, `left leg ${cycle.leftOver} V, ngspice ${p.left_over}`)
    p.ns.forEach((t, k) => {
      const now = cycle.at(t * 1e-9)
      const near = (mine: number, theirs: number, by: number, what: string) =>
        assert.ok(Math.abs(mine - theirs) < by, `${what} ${mine} at ${t} ns, ngspice ${theirs}`)
      near(now.left, p.left[k], 18, 'left leg')
      near(now.right, p.right[k], 23, 'right leg')
      near(now.i, p.i[k], 0.8, 'coil')
    })
  })
}

test('the drawn period runs through the circuit in order, and ends where it began', () => {
  for (const wide of [false, true]) {
    const parts = partsOf(turned(135), wide)
    let last = -1
    for (let u = 0; u < 1; u += 0.001) {
      const part = partAt(parts, u)
      const t = timeAt(u, part)
      assert.ok(t > last)
      assert.ok(Math.abs(placeOf(t, part) - u) < 1e-9)
      last = t
    }
    assert.ok(Math.abs(timeAt(1, parts[7]) - 2 * HALF) < 1e-15)
    assert.deepEqual(parts.map((p) => isOpen(p.phase)), [true, false, true, false, true, false, true, false])
  }
})

const degrees = Array.from({ length: DEGREES[1] - DEGREES[0] + 1 }, (_, i) => DEGREES[0] + i)
test('round 1: a later right leg always gives more, and both legs come down all the way', () => {
  const all = degrees.map(turned)
  all.forEach((c, i) => {
    assert.ok(i === 0 || c.volts > all[i - 1].volts)
    assert.ok(c.leftOver < SOFT_VOLTS && c.rightOver < SOFT_VOLTS, `${degrees[i]} degrees`)
  })
  assert.ok(turned(FROM).volts < LOW - 8)
  assert.ok(all.filter((c) => c.volts >= LOW && c.volts <= HIGH).length >= 8)
})

const gaps = Array.from({ length: (GAPS[1] - GAPS[0]) / 5 + 1 }, (_, i) => GAPS[0] + 5 * i)
test('round 2: each supply can be solved with spare time, and the answer to the first is wrong for the second', () => {
  const good = NIGHTS.map((night) => gaps.filter((g) => !missOf(g, night)))
  good.forEach((all, i) => {
    assert.ok(all.length >= 8, `${all.length} settings`)
    for (const g of all) {
      const rest = restOf('left', held(g, NIGHTS[i])).rest!
      assert.ok(g - rest.from >= SPARE && rest.to - g >= SPARE)
      assert.ok(held(g, NIGHTS[i]).rightOver < SOFT_VOLTS)
      assert.ok(Math.abs(held(g, NIGHTS[i]).volts - 48) < 0.5)
    }
  })
  for (const g of good[0]) assert.ok(missOf(g, NIGHTS[1]))
})

test('round 2: the left leg is the first that does not come down', () => {
  for (const night of NIGHTS) {
    const c = held(gaps[0], night)
    assert.ok(restOf('left', c).rest!.from > restOf('right', c).rest!.from)
  }
  const day = held(100, { load: 1, series: SERIES })
  assert.ok(day.leftOver < SOFT_VOLTS && day.rightOver < SOFT_VOLTS)
})

test('voltage that is left is heat. A short needs the other diode to conduct again', () => {
  for (const night of NIGHTS)
    for (const g of gaps) {
      const c = held(g, night)
      if (missOf(g, night) === 'short') assert.ok(!shorts(c), `${g} ns`)
      if (!shorts(c)) continue
      const now = c.at(c.setting.dead - STEP)
      assert.equal(missOf(g, night), 'through')
      // The middle is back where it was, held there by the diode of the switch that opened.
      assert.ok(now.left < 12 && now.i > 0, `${g} ns: ${now.left} V, ${now.i} A`)
    }
  assert.ok(gaps.every((g) => missOf(g, NIGHTS[0]) !== 'through'))
  assert.equal(missOf(350, NIGHTS[1]), 'through')
})

const coils = Array.from({ length: 121 }, (_, i) => HENRIES[0] * (HENRIES[1] / HENRIES[0]) ** (i / 120))
test('round 3: every step can be solved, and what solved the one before never does', () => {
  const rounds = [[FIRST_JOB], ...NEW_JOBS]
  const wins = rounds.map((jobs) => jobs.map((job) => coils.filter((l) => !outcomeOf(l, job).trouble)))
  rounds.forEach((jobs, i) =>
    jobs.forEach((job, k) => {
      const good = wins[i][k]
      assert.ok(good.length >= 10, `${job.outage} V: ${good.length} of 121`)
      for (const l of good) {
        const { night, outage, plenty, degrees: most } = outcomeOf(l, job)
        assert.ok(night.leftOver < SOFT_VOLTS && night.rightOver < SOFT_VOLTS && outage.leftOver < SOFT_VOLTS)
        assert.ok(plenty >= PLENTY && most <= LIMIT && outage.volts >= LOW)
      }
      for (const before of i ? wins[i - 1].flat() : []) assert.ok(outcomeOf(before, job).trouble, `${before} H`)
    }))
})

test('the worked examples on the page', () => {
  const amps = 62.5
  const lost = (2 * SERIES * amps) / (RATIO * 400 * HALF)
  assert.equal((lost * 100).toFixed(1), '12.5')
  assert.equal((48 / FULL_LOAD_OHMS).toFixed(1), amps.toFixed(1))
  const guess = (400 / RATIO) * (135 / 180 - lost) - 1
  assert.equal(guess.toFixed(0), '49')
  assert.ok(Math.abs(DROP - 1) <= 0.1 + 1e-9)
  const day = turned(135)
  assert.equal(day.volts.toFixed(1), '48.2')
  // The game counts from the end of the gap, in which the current turns already.
  assert.ok(Math.abs(day.lost + day.setting.dead / HALF - lost) < 0.01)

  assert.equal(needed(400, SERIES).toFixed(1), '5.1')
  assert.equal(needed(400, 5e-6).toFixed(1), '7.2')
  assert.equal(held(180, NIGHTS[0]).leftAmps.toFixed(1), '5.7')
  assert.ok(missOf(180, { ...NIGHTS[0], load: 0.3 }) === 'short')

  const quarter = (Math.PI / 2) * Math.sqrt(SERIES * NODE_CAP)
  assert.equal((quarter * 1e9).toFixed(0), '199')
  // Too little current: the lowest point comes after a quarter of a swing, and is not zero.
  const wave = release('left', held(180, { load: 0.3, series: SERIES }), 400e-9)
  const low = Math.min(...wave)
  assert.ok(low > SOFT_VOLTS && Math.abs(wave.indexOf(low) * STEP - quarter) < 12e-9, `${low} V after ${wave.indexOf(low) * STEP}`)

  assert.equal(((NODE_CAP * 400 * 1e9) / 14).toFixed(0), '46')
  assert.ok(Math.abs(day.rightAmps - 14) < 0.7, `${day.rightAmps} A`)
  assert.ok(Math.abs(restOf('right', day).rest!.from - 46) < 6)
})
