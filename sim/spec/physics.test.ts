import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { dotSize } from '../../src/games/pfc/board.ts'
import { averagesAt, BUS, EFFICIENCY, LOWEST, MAINS, momentAt, neededAmps, POWER_FACTOR, SOCKET, type Run } from '../../src/games/pfc/physics.ts'
import {
  AGED, ampsAt, CAPACITOR, CUT, faradsFor, FIRST, FLOOR, holdFault, KNEE, kneeFault, lowestOf, mainsAt, momentOf, mostAmps, NEXT, outage,
  OUTAGE, OUTAGES, sinking, SOCKET_GOAL, wattsAt, type Outage,
} from '../../src/games/spec/physics.ts'

type Reference = {
  cycles: { amps: number; watts: number }[]
  moments: { t: number; mains: number; valve: number; capacitor: number; load: number; bus: number }[]
  lowest: number
}
const reference: {
  sinks: (Reference & { knee: number; watts: number })[]
  outages: (Reference & { watts: number; lasts: number; farads: number })[]
} = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, within: number, what: string) =>
  assert.ok(Math.abs(a - b) <= within, `${what}: ${a.toFixed(3)} against ${b.toFixed(3)}`)

/** At the `jumps` the mains goes or comes back, so there an average over the switching means nothing. */
function same(run: Run, { moments, lowest }: Reference, jumps: number[] = []) {
  assert.equal(run.stop, undefined)
  near(lowestOf(run), lowest, 2, 'lowest bus voltage')
  for (const m of moments) {
    const now = averagesAt(momentAt(run, m.t))
    const what = `after ${m.t} half cycles`
    near(momentAt(run, m.t).bus, m.bus, 2, `bus, ${what}`)
    near(now.load, m.load, 0.1, `load, ${what}`)
    if (jumps.includes(m.t)) continue
    near(now.in, m.mains, 0.35, `mains, ${what}`)
    near(now.out, m.valve, 0.8, `diode, ${what}`)
    near(now.capacitor, m.capacitor, 0.8, `capacitor, ${what}`)
  }
}

for (const s of reference.sinks)
  test(`the mains sinks, full power down to ${s.knee} V, ${s.watts} W: the same as in ngspice`, () => {
    same(sinking(s.knee, s.watts), s)
    near(s.cycles[9].amps, ampsAt(FLOOR, s.knee, s.watts), 0.05, 'current at 176 V')
    near(s.cycles[9].watts * EFFICIENCY * POWER_FACTOR, wattsAt(FLOOR, s.knee, s.watts), s.watts * 0.01, 'power at 176 V')
  })

for (const o of reference.outages)
  test(`no mains for ${o.lasts * 10} ms, ${o.watts} W, ${o.farads * 1e3} mF: the same as in ngspice`, () => same(outage({ ...o, room: 1 }, o.farads), o, [CUT, CUT + o.lasts]))

test('every event starts from the settled supply', () => {
  assert.equal(mainsAt(0), MAINS)
  assert.equal(mainsAt(10), FLOOR)
  for (const v of [220, 206, 190, 176]) near(mainsAt(momentOf(v)), v, 1e-9, 'there and back')
  near(sinking(206, 3000).moments[0].bus, BUS, 1e-9, 'bus')
})

/* —— Which settings win —— */

const range = (from: number, to: number) => Array.from({ length: Math.round(to - from) + 1 }, (_, i) => from + i)
const knees = (c: (typeof NEXT)[number]) => range(...KNEE).filter((k) => !kneeFault(k, c))
const tenths = (o: Outage) => range(10, 55).filter((c) => !holdFault(c / 1e4, o))

test('each task has several settings that work, and all of them leave room', () => {
  assert.deepEqual([FIRST, ...NEXT].map(knees).map((k) => [k[0], k.at(-1)]), [[206, 209], [185, 193], [192, 200]])
  assert.deepEqual([OUTAGE, ...OUTAGES].map(tenths).map((c) => [c[0], c.at(-1)]), [[24, 30], [39, 48], [37, 41]])
  for (const c of [FIRST, ...NEXT]) for (const k of knees(c)) {
    assert.ok(mostAmps(k, c.watts) <= SOCKET_GOAL && SOCKET_GOAL < SOCKET)
    assert.equal(wattsAt(c.busy, k, c.watts), c.watts)
  }
  for (const o of [OUTAGE, ...OUTAGES]) for (const c of tenths(o)) assert.ok(lowestOf(outage(o, (c / 1e4) * AGED)) > LOWEST)
})

test('where a slider starts is never an answer, and the old answer does not solve round 3', () => {
  assert.equal(kneeFault(FLOOR, FIRST), 'socket')
  assert.equal(holdFault(1.2e-3, OUTAGE), 'empty')
  for (const c of NEXT) for (const k of knees(FIRST)) assert.ok(kneeFault(k, c), `${k} V`)
  for (const o of OUTAGES) for (const c of tenths(OUTAGE)) assert.ok(holdFault(c / 1e4, o), `${c / 10} mF`)
})

test('a retry in round 3 is another task', () => {
  assert.ok(kneeFault(186, NEXT[1]) && kneeFault(200, NEXT[0]))
  assert.notDeepEqual(tenths(OUTAGES[0]), tenths(OUTAGES[1]))
})

test('below the knee the current stays where it is, above it the supply gives everything', () => {
  for (const v of [205, 190, 176]) near(ampsAt(v, 206, 3000), neededAmps(206, 3000), 1e-9, `${v} V`)
  assert.equal(wattsAt(207, 206, 3000), 3000)
})

test('the worst moment for an outage is the lowest point of the bus', () => {
  const before = outage(OUTAGE, CAPACITOR).moments.filter((m) => m.t <= 2.25)
  near(Math.min(...before.map((m) => m.bus)), momentAt(outage(OUTAGE, CAPACITOR), CUT).bus, 0.05, 'bus')
})

test('at 350 V the supply stops and the bus stays charged', () => {
  const { stop, moments } = outage(OUTAGE, 1.5e-3)
  assert.equal(stop?.volts, LOWEST)
  for (const m of moments.filter(({ t }) => t >= stop!.at)) assert.deepEqual([m.bus, Math.abs(m.amps), m.watts], [LOWEST, 0, 0])
})

test('the drawing can show every current of this level', () => {
  for (const run of [sinking(FLOOR, 3000), outage(OUTAGE, 1e-3), outage(OUTAGES[0], 5.5e-3)])
    for (const m of run.moments) for (const amps of Object.values(averagesAt(m))) assert.ok(dotSize(amps) >= 0 && Math.abs(amps) < 72)
})

/* —— The numbers on the page —— */

test('page: the lowest voltage for full power', () => {
  assert.equal((3000 / 0.95 / 0.99).toFixed(0), '3190')
  assert.equal((3190 / 16).toFixed(1), '199.4')
  assert.equal((3190 / 15.5).toFixed(1), '205.8')
  assert.equal(neededAmps(MAINS, 3000).toFixed(1), '14.5')
  assert.equal(mostAmps(206, 3000).toFixed(1), '15.5')
  assert.equal(neededAmps(180, 3000).toFixed(1), '17.7')
  assert.equal(Math.round(wattsAt(198, 206, 3000) / 10) * 10, 2880)
  assert.equal(Math.round(wattsAt(176, 206, 3000) / 10) * 10, 2560)
})

test('page: the capacitor for 10 ms', () => {
  const start = Math.round(momentAt(outage(OUTAGE, CAPACITOR), CUT).bus)
  assert.equal(start, 395)
  near(30 / 45 / 372.5, faradsFor(3000, 0.01, 395), 1e-9, 'charge and energy give the same')
  assert.equal((faradsFor(3000, 0.01, 395) * 1e3).toFixed(1), '1.8')
  assert.equal((faradsFor(3000, 0.01, 400) * 1e3).toFixed(1), '1.6')
  assert.equal((1.8 / AGED).toFixed(2), '2.25')
  assert.equal(Math.round(lowestOf(outage(OUTAGE, 2.4e-3))), 362)
  assert.equal(Math.round(lowestOf(outage(OUTAGE, 2.4e-3 * AGED))), 352)
})

test('page: efficiency of two stages', () => {
  assert.equal((0.98 * 0.97).toFixed(4), '0.9506')
  assert.equal(Math.round(3000 / 0.9506 - 3000), 156)
  assert.equal(Math.round(3000 / 0.97 - 3000), 93)
})
