import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  currentsOf, GAP, HOT, KNOWN, lookAt, MANY, meanOf, momentAt, NORMAL, packed, partOf, PERIOD, rippleOf, SAFE_FILL, SAG, SAGGED, settledAt, SPAN, THIN,
  tooHot, troubleOf, TURNS, TWISTS, USUAL, WIRE, type Choice, type Job, type Trouble,
} from '../../src/games/inductor-design/level.ts'
import { BUS, EFFICIENCY, instant, look, LOW, TALL } from '../../src/games/inductor-design/physics.ts'
import { acFactor, copperArea, fluxAt, fullAt, resistivity, thermalResistance, windingOhms } from '../../src/games/magnetics/physics.ts'
import { dotSize } from '../../src/games/pfc/board.ts'

type Run = {
  core: 'TALL' | 'LOW'; turns: number; gap: number; vac: number; watts: number; celsius: number
  peak: number; rms: number; mean: number; bus: [number, number]
  cycles: { share: number; mean: number; low: number; high: number; flux: number }[]
  zoom: { at: number; coil: number; switch: number; valve: number }[]
}
const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const reference: { netlist: object; runs: Run[] } = read('./reference.json')
const CORES = { TALL, LOW }
const near = (got: number, want: number, share: number, what: string) => assert.ok(Math.abs(got / want - 1) <= share, `${what}: ${got}, wanted ${want}`)
const within = (got: number, want: number, by: number, what: string) => assert.ok(Math.abs(got - want) <= by, `${what}: ${got}, wanted ${want}`)
const partIn = (r: Run) => ({ core: CORES[r.core], turns: r.turns, gap: r.gap, wire: 2e-3 })
const nameOf = (r: Run) => `${r.core}, ${r.turns} turns, ${r.gap * 1e3} mm, ${r.vac} V, ${r.watts} W`

/* —— The whole circuit over half a mains cycle —— */

test('the circuit simulated is the one that level 6 draws, and its test compares that drawing', () => {
  assert.deepEqual(reference.netlist, read('../pfc/reference.json').netlist)
})

for (const r of reference.runs)
  test(`the coil matches the full circuit in ngspice: ${nameOf(r)}`, () => {
    const part = partIn(r)
    const l = look(part, r.vac, r.celsius, r.watts)
    assert.ok(r.bus[0] > 390 && r.bus[1] < 410)
    for (const c of r.cycles) {
      const i = instant(part, Math.SQRT2 * r.vac * Math.sin(Math.PI * c.share), c.mean, r.celsius)
      within(i.low, Math.max(0, c.low), 0.1, `lowest current at ${c.share}`)
      within(i.to, c.flux, 0.006, `flux density at ${c.share}`)
      // Past the knee a small error in flux is a large one in current.
      if (l.fill < 1) near(i.high, c.high, 0.025, `highest current at ${c.share}`)
    }
    if (l.fill > 1) return assert.ok(l.peak > 20 && r.peak > 20, 'both spike past the limit')
    // At 12 turns the loop of the simulation overshoots a little.
    near(l.peak, r.peak, r.turns < 18 ? 0.04 : 0.01, 'highest current')
  })

test('each branch in the zoom, moment by moment', () => {
  for (const r of reference.runs) {
    const part = partIn(r)
    const l = look(part, r.vac, r.celsius, r.watts)
    if (l.fill > 1 || r.turns < 18) continue
    for (const z of r.zoom) {
      const m = momentAt(part, l.worst, r.celsius, z.at * PERIOD)
      const edge = [0, l.worst.on, 1].some((e) => Math.abs((z.at % 1) - e) < 0.03)
      if (edge) continue
      const { low, out } = currentsOf(m, r.watts)
      within(m.amps, z.coil, 0.7, `${nameOf(r)}, coil at ${z.at}`)
      within(low, z.switch, 0.7, `${nameOf(r)}, switch at ${z.at}`)
      within(out, z.valve, 0.7, `${nameOf(r)}, diode at ${z.at}`)
    }
  }
})

test('the current of the coil never turns round', () => {
  for (const turns of [10, 14, 18, 27])
    for (const [, low] of lookAt(SAGGED, { ...KNOWN, turns }, 90).band) assert.ok(low >= 0)
})

/* —— What the player sees —— */

const times = Array.from({ length: 3000 }, (_, i) => ((i + 0.5) / 3000) * SPAN)
test('the zoom rises while the switch is on, falls while it is off, and averages what the mains asks for', () => {
  for (const choice of [KNOWN, { ...MANY, turns: MANY.turns / 2 }, { ...KNOWN, turns: 12 }]) {
    const l = lookAt(SAGGED, choice, 90)
    const part = partOf(SAGGED, choice)
    const all = times.map((t) => momentAt(part, l.worst, 90, t))
    near(all.reduce((sum, m) => sum + m.amps, 0) / all.length, meanOf(l), 0.01, 'average')
    near(Math.max(...all.map((m) => m.amps)), l.peak, 0.01, 'highest')
    all.slice(1).forEach((m, i) => {
      if (m.phase === all[i].phase && m.phase !== 'empty') assert.equal(m.amps > all[i].amps, m.phase === 'on')
    })
  }
  assert.ok(times.some((t) => momentAt(partOf(SAGGED, { ...KNOWN, turns: 12 }), lookAt(SAGGED, { ...KNOWN, turns: 12 }, 90).worst, 90, t).phase === 'empty'))
})

test('what the branches carry adds up, and more current never gets smaller dots', () => {
  for (const phase of ['on', 'off'] as const) {
    const c = currentsOf({ phase, amps: 12 }, 1500)
    assert.equal(c.low + c.out, c.in)
    assert.equal(c.capacitor + c.load, c.out)
  }
  for (let a = 0; a < 60; a += 0.5) assert.ok(dotSize(a + 0.5) >= dotSize(a))
})

test('what the first guess says: a thicker wire cools the coil, then no longer fits, and leaves the current alone', () => {
  const wires = Array.from({ length: 11 }, (_, i) => THIN.wire + i / 10)
  const at = (wire: number) => ({ ...THIN, wire })
  const temps = wires.map((w) => settledAt(USUAL, at(w)))
  assert.ok(tooHot(temps[0]))
  temps.slice(1).forEach((t, i) => assert.ok(t < temps[i]))
  assert.ok(packed(USUAL, at(2.1)).fits && !packed(USUAL, at(2.2)).fits)
  const [first, last] = [wires[0], 2.1].map((w) => lookAt(USUAL, at(w), settledAt(USUAL, at(w))).peak)
  near(first, last, 0.01, 'highest current')
})

test('what the second guess says: half the turns, about four times the ripple, the same average', () => {
  const at = (turns: number) => lookAt(SAGGED, { ...MANY, turns }, settledAt(SAGGED, { ...MANY, turns }))
  const [many, half] = [at(MANY.turns), at(MANY.turns / 2)]
  assert.ok(packed(SAGGED, MANY).fits)
  near(rippleOf(half) / rippleOf(many), 4, 0.06, 'ripple')
  near(many.henries / half.henries, 4, 1e-9, 'inductance')
  assert.equal(meanOf(half), meanOf(many))
})

/* —— The tasks —— */

const range = ({ min, max, step = 1 }: { min: number; max: number; step?: number }) =>
  Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => Number((min + i * step).toFixed(1)))
const tally = (job: Job, choices: Choice[]) => {
  const count: Partial<Record<Trouble | 'fine', number>> = {}
  for (const c of choices) {
    const t = troubleOf(job, c) ?? 'fine'
    count[t] = (count[t] ?? 0) + 1
  }
  return count
}

test('round 1: too thin gets hot, too thick does not fit, and 176 V needs a thicker wire than 220 V', () => {
  const at = (job: Job) => range(WIRE).map((wire) => troubleOf(job, { ...THIN, wire }))
  const low = at(SAGGED)
  assert.equal(low[0], 'hot')
  assert.equal(low[low.length - 1], 'unfit')
  assert.equal(low.filter((t) => !t).length, 6)
  assert.ok(at(USUAL).filter((t) => !t).length > 6)
})

test('round 2: every trouble but a cold full core can happen, and some settings pass', () => {
  const all = range(TURNS).flatMap((turns) => range(WIRE).map((wire) => ({ ...MANY, turns, wire })))
  const count = tally(SAGGED, all)
  for (const t of ['ripple', 'hot', 'edge', 'unfit', 'fine'] as const) assert.ok(count[t], t)
  assert.ok(count.fine! / all.length < 0.12)
  assert.equal(troubleOf(SAGGED, { ...MANY, turns: MANY.turns / 2 }), 'ripple')
  assert.equal(troubleOf(SAGGED, MANY), 'hot')
})

test('round 3: the known design passes before and not after, and the reasoning of the page leads to one that does', () => {
  assert.equal(troubleOf(SAGGED, KNOWN), undefined)
  const [low, strong] = TWISTS.map((t) => t.job)
  assert.equal(troubleOf(low, KNOWN), 'unfit')
  // Only a thinner wire: it fits, and gets too hot in the warmer case, whatever the gap.
  for (const gap of range(GAP)) assert.ok(troubleOf(low, { ...KNOWN, wire: 1.8, gap }))
  // Fewer turns until the same wire fits.
  assert.equal(packed(low, { ...KNOWN, turns: 25 }).fits, false)
  assert.equal(troubleOf(low, { ...KNOWN, turns: 24 }), undefined)

  assert.equal(troubleOf(strong, KNOWN), 'edge')
  for (const wire of [2.1, 1.9, 1.8]) assert.ok(troubleOf(strong, { ...KNOWN, wire }), 'the wire alone does not help')
  assert.equal(troubleOf(strong, { ...KNOWN, gap: 3.5 }), undefined)
  assert.equal(troubleOf(strong, { ...KNOWN, turns: 22 }), undefined)
})

test('round 3: every kind of loss is within reach', () => {
  for (const { id, job } of TWISTS) {
    const some = range({ min: 12, max: 38, step: 2 }).flatMap((turns) => range({ min: 0, max: 4, step: 0.4 }).map((gap) => ({ turns, gap, wire: 1.8 })))
    const count = tally(job, [...some.filter((c) => packed(job, c).fits), { ...KNOWN, gap: 1.8, turns: 24 }, KNOWN])
    for (const t of ['ripple', 'full', 'warm', 'hot', 'edge'] as const) assert.ok(count[t], `${id}: ${t}`)
  }
})

test('nothing that passes breaks a limit once it is warm', () => {
  for (const turns of range({ min: 20, max: 32, step: 2 }))
    for (const wire of [1.6, 1.8, 2, 2.1])
      for (const job of [SAGGED, ...TWISTS.map((t) => t.job)]) {
        const choice = { turns, gap: 2.8, wire }
        if (troubleOf(job, choice)) continue
        const end = settledAt(job, choice)
        const l = lookAt(job, choice, end)
        assert.ok(end <= HOT + 0.5 && l.peak <= job.limit && l.fill <= SAFE_FILL && l.fits)
      }
})

/* —— The page —— */

test('the worked example on the page', () => {
  assert.deepEqual([KNOWN, SAG, NORMAL, SAGGED.watts, BUS, EFFICIENCY, TALL.area, SAGGED.air], [{ turns: 27, gap: 2.8, wire: 2 }, 176, 220, 1500, 400, 0.97, 196e-6, 45])
  const end = settledAt(SAGGED, KNOWN)
  const l = lookAt(SAGGED, KNOWN, end)
  // Inductance
  assert.equal((1500 / 0.97 / 176).toFixed(1), '8.8')
  assert.equal(((1500 / 0.97 / 176) * 1.414).toFixed(1), '12.4')
  assert.equal(meanOf(l).toFixed(1), '12.4')
  assert.equal((176 * 1.414).toFixed(0), '249')
  within(1 - 249 / 400, 0.378, 0.001, 'share of the time on')
  assert.equal(l.worst.on.toFixed(3), '0.378')
  assert.equal(rippleOf(l).toFixed(1), '10.4')
  assert.equal(((249 * 3.78) / 10.4).toFixed(1), '90.5')
  assert.equal((l.henries * 1e6).toFixed(0), '90')
  assert.equal((12.4 + 5.2).toFixed(1), '17.6')
  assert.equal(l.peak.toFixed(1), '17.6')
  // Turns
  assert.equal(((90 * 17.6) / (0.3 * 196)).toFixed(1), '26.9')
  assert.equal(l.flux.toFixed(2), '0.30')
  // Copper
  assert.equal((27 * TALL.turnLength).toFixed(2), '2.04')
  assert.equal((copperArea(2e-3) * 1e6).toFixed(2), '1.57')
  assert.equal((resistivity(end) * 1e6).toFixed(4), '0.0213')
  assert.equal(((0.0213 * 2.04) / 1.57).toFixed(3), '0.028')
  const ohms = windingOhms(TALL, 27, 2e-3, end)
  assert.equal((ohms * 1e3).toFixed(0), '28')
  const factor = acFactor(TALL, 27, 2e-3, 1 / PERIOD, end)
  near(factor, 2, 0.05, 'resistance to the ripple')
  const ripple = Math.sqrt((l.copper / ohms - meanOf(l) ** 2 / 2) / factor)
  assert.equal(ripple.toFixed(1), '2.7')
  assert.equal(Math.hypot(8.8, 2.7).toFixed(1), '9.2')
  near(reference.runs[0].rms, 9.2, 0.005, 'RMS current in ngspice')
  assert.equal((9.2 ** 2 * 0.028).toFixed(1), '2.4')
  assert.equal((ripple ** 2 * ohms * (factor - 1)).toFixed(1), '0.2')
  assert.equal(l.copper.toFixed(1), '2.6')
  assert.equal(l.iron.toFixed(1), '0.6')
  assert.equal((l.copper + l.iron).toFixed(1), '3.2')
  assert.equal(thermalResistance(TALL).toFixed(0), '11')
  assert.deepEqual([(end - 45).toFixed(0), end.toFixed(0)], ['36', '81'])
  // Why it is enough
  assert.equal(fullAt(TALL, 2.8e-3, end).toFixed(2), '0.39')
  assert.equal((l.fill * 100).toFixed(0), '76')
  assert.equal(((fluxAt(TALL, 27, 2.8e-3, 20, end) / fullAt(TALL, 2.8e-3, end)) * 100).toFixed(0), '87')
  assert.deepEqual([packed(SAGGED, KNOWN).layers, packed(SAGGED, KNOWN).room], [3, 3])
  const more: Job = { ...SAGGED, watts: 1650 }
  const strained = lookAt(more, KNOWN, settledAt(more, KNOWN))
  assert.equal(troubleOf(more, KNOWN), undefined)
  assert.deepEqual([strained.peak.toFixed(1), (strained.fill * 100).toFixed(0)], ['18.9', '83'])
})
