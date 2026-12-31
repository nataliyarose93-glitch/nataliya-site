import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { acFactor, saturation, windingOhms } from '../../src/games/magnetics/physics.ts'
import {
  boundaries, CORE, coreLoss, DESIGN_MM, FREQ, gapFor, leftOver, litz, magnetizing, momentAt, peakFlux, primaryAmps, RATIO, REQUIRED_MM, saturates, topOf,
  wind, type Coil, type Layer,
} from '../../src/games/transformer-design/physics.ts'
import {
  COOL_JOB, faultOf, foilAtGap, GAP_JOB, GAP_RANGE, GAPS, LAST_JOBS, layers, LEAK_JOB, leakGoal, measure, mixed, orders, PAPER_JOB, passes, plain,
  ROOM_MM, tooThick, TURNS_JOB, type Design, type Job,
} from '../../src/games/transformer-design/tasks.ts'

type Stack = { order: string; paper: number; foil: number; leakage: number; eddy?: number }
type Reference = { fringe: { order: string; foil: number; eddy: number }[]; ladder: Stack[]; plane: Stack[]; strand: number; llc: { primary: number; secondary: number; volts: number; swing: number; period: { share: number; amps: number; linked: number }[] } }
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

test('the waveforms on screen match one period in ngspice', () => {
  const turns = 3
  for (const { share, amps, linked } of ref.llc.period) {
    const now = momentAt(turns, GAPS[turns], share)
    assert.ok(Math.abs(now.stays + now.sent - amps) < 0.5, `${share}: ${now.stays + now.sent} A, ngspice ${amps}`)
    assert.ok(Math.abs(now.flux - linked / (turns * CORE.area)) < 0.006, `${share}: ${now.flux} T, ngspice ${linked / (turns * CORE.area)}`)
  }
})

test('the drawn period: the first half pushes from the left, and what stays behind peaks when the switches open', () => {
  for (const turns of [1, 2, 3, 4]) {
    const now = (share: number) => momentAt(turns, GAPS[turns], share)
    assert.deepEqual([now(0.2).push, now(0.7).push], ['a', 'b'])
    near(now(0.5 - 1e-9).stays, leftOver(turns, GAPS[turns]), 1e-6, 'left over')
    near(now(0.5 - 1e-9).flux, peakFlux(turns), 1e-6, 'peak flux')
    near(now(1.2).flux, now(0.2).flux, 1e-6, 'it repeats')
    assert.ok([0.01, 0.1, 0.25, 0.4, 0.49].every((u) => now(u).sent > 0 && now(u + 0.5).sent < 0), 'the rectifier only passes one way')
    // Both ends are the same up to the sign, so the second half can start where the first one stopped.
    near(now(0.2).stays, -now(0.7).stays, 1e-6, 'symmetry')
  }
})

/* —— The tasks —— */

const PAPERS = Array.from({ length: 12 }, (_, i) => (i + 1) / 10)
const withOrder = (job: Job, papers: number[]) => orders(job.start.order.length / 2).flatMap((order) => papers.map((paper) => ({ ...job.start, order, paper })))
/** Everything the controls of a task can reach. */
const JOBS: Record<string, { job: Job; all: Design[] }> = {
  turns: { job: TURNS_JOB, all: [1, 2, 3, 4].map((n) => ({ ...TURNS_JOB.start, order: plain(n), gap: GAPS[n] })) },
  gap: { job: GAP_JOB, all: Array.from({ length: 28 }, (_, i) => ({ ...GAP_JOB.start, gap: Math.round(10 * (GAP_RANGE.min + i * GAP_RANGE.step)) / 10 })) },
  cool: { job: COOL_JOB, all: withOrder(COOL_JOB, [DESIGN_MM]) },
  leak: { job: LEAK_JOB, all: withOrder(LEAK_JOB, [DESIGN_MM]) },
  paper: { job: PAPER_JOB, all: withOrder(PAPER_JOB, PAPERS) },
  lastA: { job: LAST_JOBS[0], all: withOrder(LAST_JOBS[0], PAPERS) },
  lastB: { job: LAST_JOBS[1], all: withOrder(LAST_JOBS[1], PAPERS) },
}
const winners = (name: string) => JOBS[name].all.filter((d) => passes(d, JOBS[name].job.task))
const names = (designs: Design[]) => [...new Set(designs.map((d) => d.order.join('')))].sort()

test('insulation without margin never passes and is always looked at first', () => {
  for (const [name, { job }] of Object.entries(JOBS))
    for (const turns of [1, 2, 3, 4])
      for (const order of orders(turns))
        for (const paper of PAPERS.filter((p) => p < DESIGN_MM))
          assert.equal(faultOf({ ...job.start, order, paper }, job.task), paper < REQUIRED_MM ? 'thin' : 'slim', `${name} ${order.join('')} ${paper}`)
})

for (const [name, { job, all }] of Object.entries(JOBS))
  test(`${name}: starts wrong and has a few right answers`, () => {
    assert.ok(!passes(job.start, job.task))
    const right = winners(name)
    assert.ok(right.length > 0 && right.length <= all.length / 3, `${right.length} of ${all.length}`)
  })

test('what the guesses say', () => {
  // Round 1: half the turns, twice the flux. The gap leaves the flux alone and raises what stays on the left.
  near(peakFlux(2) / peakFlux(4), 2, 1e-9, 'flux')
  assert.ok(leftOver(3, 1) > 1.5 * leftOver(3, 0.5))
  assert.equal(momentAt(3, 0.5, 0.4).flux, momentAt(3, 3, 0.4).flux)
  // Round 2: the hill, and what half of it leaves of the leakage.
  assert.deepEqual([topOf(layers('ppss')), topOf(layers('pssp'))], [2, 1])
  const tall = wind(plain(4), DESIGN_MM, HENRY).leakage
  for (const d of winners('leak')) near(wind(d.order, DESIGN_MM, HENRY).leakage / tall, 0.3, 0.05, 'about three tenths')
  // Round 3: seven places, and none of the options is a close call.
  assert.equal(boundaries(mixed(4)), 7)
  assert.equal(faultOf({ ...PAPER_JOB.start, paper: DESIGN_MM }, PAPER_JOB.task), 'full')
  assert.ok(measure({ ...PAPER_JOB.start, paper: DESIGN_MM }).depth > ROOM_MM + 0.9)
})

test('the hottest layer is always next to the top of a hill, as the cards say', () => {
  for (const turns of [2, 3, 4])
    for (const order of orders(turns)) {
      const { slices } = wind(order, DESIGN_MM, HENRY)
      const hot = slices.reduce((a, b) => (b.watts > a.watts ? b : a))
      if (topOf(order) > 1) near(Math.max(Math.abs(hot.before), Math.abs(hot.after)), topOf(order), 1e-9, order.join(''))
    }
})

test('the last step can be won by the height of the hill, not by luck', () => {
  for (const { task, start } of LAST_JOBS) {
    const fits = orders(start.order.length / 2)
      .map((order) => ({ ...start, order }))
      .filter((d) => !foilAtGap(d) && !tooThick(measure(d).depth))
    const right = fits.filter((d) => measure(d).top === task.hill)
    const won = right.filter((d) => passes(d, task))
    assert.ok(won.length >= 0.8 * right.length, `${won.length} of ${right.length}`)
    // Any other height is wrong, and the check says so in the right direction.
    for (const d of fits) {
      const { top } = measure(d)
      if (top < task.hill!) assert.equal(faultOf(d, task), 'leakLow', d.order.join(''))
      if (top > task.hill!) assert.ok(['leakHigh', 'copper'].includes(faultOf(d, task)!), d.order.join(''))
    }
  }
})

test('nothing that solved an earlier step solves the job that starts from it', () => {
  const [first, second] = LAST_JOBS
  for (const d of [...winners('leak'), ...winners('paper')]) assert.ok(!passes(d, first.task), d.order.join(''))
  for (const d of [...winners('cool'), ...withOrder(COOL_JOB, [0.5, 0.8]).filter((d) => topOf(d.order) === 1)]) assert.ok(!passes(d, second.task), d.order.join(''))
  assert.deepEqual(names(winners('lastA')).filter((o) => names([...winners('leak'), ...winners('paper')]).includes(o)), [])
})

test('foil next to the air gap never passes, because the field solver finds it far too hot', () => {
  const swapped = (order: string) => order.replace(/./g, (l) => (l === 'p' ? 's' : 'p'))
  const added = new Map(ref.fringe.map((r) => [r.order, r.foil + r.eddy]))
  for (const [order, watts] of added) if (order[0] === 's') assert.ok(watts > 20 && watts > added.get(swapped(order))! + 8, `${order}: ${watts} W`)
  for (const name of ['cool', 'leak', 'paper', 'lastA', 'lastB'])
    for (const d of winners(name)) {
      const extra = added.get(d.order.join('')) ?? 0
      assert.ok(!foilAtGap(d) && extra > 4 && extra < 21, `${name} ${d.order.join('')}`)
      // The page says that this heat puts every winner over the limit.
      assert.ok(measure(d).heat + extra > JOBS[name].job.task.heat!, `${name} ${d.order.join('')} stays cool`)
    }
})

test('every hint can come up', () => {
  const seen = new Set(Object.values(JOBS).flatMap(({ job, all }) => all.map((d) => faultOf(d, job.task))))
  for (const fault of ['thin', 'slim', 'full', 'saturated', 'core', 'copper', 'beside', 'gapSmall', 'gapLarge', 'leakLow', 'leakHigh'] as const) assert.ok(seen.has(fault), fault)
})

/* —— The page —— */

test('the worked example on the page', () => {
  const MU0 = 4e-7 * Math.PI
  const { area, turnLength, window } = CORE
  assert.equal(Math.round(400 / 49), RATIO)
  // Step 2: 0.19 T, about six tenths of what the core holds, and 0.58 T with one turn.
  near((49 * 5) / (2 * 3 * 211), 0.19, 0.03, 'by hand')
  near(peakFlux(3), 0.19, 0.03, 'peak flux')
  near(peakFlux(3) / saturation(100), 0.6, 0.03, 'share')
  near(saturation(100), 0.32, 0.01, 'limit')
  near(peakFlux(1), 0.58, 0.01, 'one turn')
  // Step 3: 109 uH by the formula, 126 with the fringe, and 7.8 A left.
  near((MU0 * 24 ** 2 * area) / 1.4e-3, 109e-6, 0.005, 'formula')
  near(magnetizing(3, 1.4), 126e-6, 0.005, 'with the fringe')
  near((392 * 5) / 125, 15.7, 0.005, 'swing')
  near(leftOver(3, 1.4), 7.8, 0.01, 'left over')
  assert.ok(passes({ ...GAP_JOB.start, gap: 1.4 }, GAP_JOB.task))
  // Step 4: one hill of 32 turns, then two of 16.
  const hill = (turns: number, copper: number) => ((MU0 * turns ** 2 * turnLength) / window.height) * (copper / 3 + 0.5e-3)
  const mixedUp = { ...LEAK_JOB.start, order: layers('ppsssspp') }
  near(measure(LEAK_JOB.start).depth - 0.5, 6.6, 1e-6, 'thickness of one hill')
  near((measure(mixedUp).depth - 1) / 2, 3.25, 1e-6, 'thickness of two hills')
  near(hill(32, 6.6e-3), 12e-6, 0.01, 'one hill')
  near(hill(32, 6.6e-3) * 1e6, measure(LEAK_JOB.start).leak, 0.02, 'one hill, in the game')
  near(hill(16, 3.25e-3), 1.75e-6, 0.01, 'one of two')
  near(2 * hill(16, 3.25e-3) * 1e6, measure(mixedUp).leak, 0.03, 'two hills, in the game')
  // Step 5: enough, and 4 % of the coil is 2 % of the frequency.
  assert.ok(passes(mixedUp, LEAK_JOB.task))
  assert.deepEqual([LEAK_JOB.task.outside, ...leakGoal(LEAK_JOB.task.outside!)], [21, 3, 5])
  near(Math.sqrt(25 / 24), 1.02, 0.001, 'frequency')
  // The field solver, with bare ends: 6 to 12 % less.
  for (const [i, r] of ref.ladder.entries()) if (['ppppssss', 'ppsssspp'].includes(r.order) && r.paper < 1) near(ref.plane[i].leakage / r.leakage, 0.91, 0.04, r.order)
})

test('the numbers on the cards', () => {
  // The coolest number of turns is in the middle, for the order that goes with them.
  const heats = [1, 2, 3, 4].map((n) => measure({ order: plain(n), gap: GAPS[n], paper: DESIGN_MM }).heat)
  assert.equal(heats.indexOf(Math.min(...heats)), 2)
  assert.ok(coreLoss(2) > 20 && heats[3] > 30)
})
