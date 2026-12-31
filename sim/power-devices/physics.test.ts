import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { atRating, HIGHEST_BUS, KINDS, KNOWN, LEAST, MOST, NEW_JOBS, RATINGS, START } from '../../src/games/power-devices/jobs.ts'
import { DEVICES, DIODE, MOST_HEAT, periodOf, SHARE, troubleOf, type Kind, type Period } from '../../src/games/power-devices/physics.ts'

type Wave = { t: number[]; v: number[]; i: number[] }
type Run = {
  device: Kind; ohm: number; bus: number; source: number; watts: number; f: number
  total: number; on: number; closing: number; opening: number; amps: [number, number]; peak: number; rush: number
  closing_wave?: Wave; opening_wave?: Wave
}
const { runs }: { runs: Run[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const near = (ours: number, theirs: number, share: number, least: number, what: string) =>
  assert.ok(Math.abs(ours - theirs) < Math.max(share * theirs, least), `${what}: ${ours.toFixed(2)}, ngspice ${theirs.toFixed(2)}`)
const rush = (p: Period) => Math.max(...p.closing.map((s) => s.amps))

for (const r of runs)
  test(`${r.device}, ${(r.ohm * 1e3).toFixed(0)} mΩ, ${r.bus} V, ${r.f / 1e3} kHz`, () => {
    const p = periodOf({ kind: r.device, ohm: r.ohm, bus: r.bus, from: r.source, watts: r.watts, f: r.f })
    near(p.heat.total, r.total, 0.085, 0, 'heat')
    near(p.heat.on, r.on, 0.05, 0.1, 'while on')
    near(p.heat.closing, r.closing, 0.12, 0.25, 'closing')
    near(p.heat.opening, r.opening, 0.13, 0.1, 'opening')
    near(p.peak, r.peak, 0.045, 0, 'highest voltage')
    near(rush(p), r.rush, 0.08, 0, 'highest current')
    near(p.amps[0], r.amps[0], 0.02, 0, 'coil at the start')
    near(p.amps[1], r.amps[1], 0.02, 0, 'coil at the end')
  })

/** The curves may be a few ns apart, so each point needs a match close by in time. */
for (const r of runs.filter((o) => o.closing_wave))
  test(`waveforms: ${r.device}, ${(r.ohm * 1e3).toFixed(0)} mΩ, ${r.bus} V`, () => {
    const p = periodOf({ kind: r.device, ohm: r.ohm, bus: r.bus, from: r.source, watts: r.watts, f: r.f })
    for (const [wave, samples] of [[r.closing_wave!, p.closing], [r.opening_wave!, p.opening]] as const)
      wave.t.forEach((t, k) => {
        const close = samples.filter((s) => Math.abs(s.t - 10e-9 - t) <= 6e-9)
        const all = close.length ? close : [samples[samples.length - 1]]
        assert.ok(Math.min(...all.map((s) => Math.abs(s.volts - wave.v[k]))) < 0.03 * r.bus, `${wave.v[k]} V at ${t}`)
        assert.ok(Math.min(...all.map((s) => Math.abs(s.amps - wave.i[k]))) < 1.6, `${wave.i[k]} A at ${t}`)
      })
  })

const OHMS = Array.from({ length: 121 }, (_, i) => LEAST * (MOST / LEAST) ** (i / 120))
const wins = (job: Omit<Period['setting'], 'ohm'>) => OHMS.filter((ohm) => !troubleOf(periodOf({ ...job, ohm })))

test('round 1: less resistance first cools the switch and then heats it', () => {
  const heat = OHMS.map((ohm) => periodOf({ ...KNOWN, ohm }).heat)
  const best = heat.reduce((k, h, i) => (h.total < heat[k].total ? i : k), 0)
  heat.forEach((h, i) => {
    if (i && i <= best) assert.ok(h.total < heat[i - 1].total + 0.01)
    if (i > best) assert.ok(h.total > heat[i - 1].total - 0.01)
    if (i) assert.ok(h.on > heat[i - 1].on && h.closing + h.opening < heat[i - 1].closing + heat[i - 1].opening)
  })
  assert.ok(best > 20 && best < 90)
  assert.ok(periodOf({ ...KNOWN, ohm: LEAST }).heat.total > 1.5 * heat[best].total)
  assert.ok(periodOf({ ...KNOWN, ohm: START }).heat.total > 1.5 * heat[best].total)
})

test('round 2: a middle resistance, then the middle rating', () => {
  const ok = wins(KNOWN)
  assert.ok(ok.length > 40 && ok[0] > 1.3 * LEAST && ok[ok.length - 1] < 0.75 * START)
  assert.equal(troubleOf(periodOf({ ...KNOWN, ohm: START })), 'conducting')
  assert.equal(troubleOf(periodOf({ ...KNOWN, ohm: LEAST })), 'switching')
  assert.deepEqual(RATINGS.map((k) => troubleOf(periodOf(atRating(k)))), ['thin', undefined, 'conducting'])
  assert.equal(atRating('si650').ohm, KNOWN.ohm)
})

test('round 3: the old switch fails, and what wins has room', () => {
  for (const job of NEW_JOBS.flat()) {
    assert.ok(troubleOf(periodOf({ ...KNOWN, ...job })), `${job.bus} V, ${job.f} Hz`)
    const good = KINDS.filter((kind) => wins({ ...job, kind }).length)
    assert.deepEqual(good, job.bus > 700 ? ['sic1200'] : ['sic650', 'gan650', 'sic1200'])
    for (const kind of good) assert.ok(wins({ ...job, kind }).length > 25)
  }
  for (const [a, b] of NEW_JOBS) assert.notDeepEqual(a, b)
})

test('no result sits between the game and ngspice', () => {
  for (const r of runs) {
    const ours = periodOf({ kind: r.device, ohm: r.ohm, bus: r.bus, from: r.source, watts: r.watts, f: r.f })
    const { rated } = DEVICES[r.device]
    assert.equal(r.peak > SHARE * rated, ours.peak > SHARE * rated, `${r.device} ${r.ohm} ${r.bus} V: ${r.peak} V`)
    if (Math.abs(ours.heat.total - MOST_HEAT) > 0.6) assert.equal(r.total > MOST_HEAT, ours.heat.total > MOST_HEAT, `${r.device} ${r.ohm}: ${r.total} W`)
  }
})

test('the numbers on the page', () => {
  assert.deepEqual([KNOWN.kind, KNOWN.ohm, KNOWN.bus, KNOWN.from, KNOWN.watts, KNOWN.f], ['si650', 0.12, 400, 200, 1500, 100e3])
  const p = periodOf(KNOWN)
  assert.deepEqual([KNOWN.watts / KNOWN.from, p.duty], [7.5, 0.5])
  assert.equal((7.5 ** 2 * 0.12 * 0.5).toFixed(1), '3.4')
  assert.equal(p.heat.on.toFixed(1), '3.4')
  const [closing, opening] = [p.heat.closing / KNOWN.f, p.heat.opening / KNOWN.f].map((j) => (j * 1e6).toFixed(1))
  assert.deepEqual([closing, opening], ['18.6', '12.0'])
  const power = p.closing.map((s) => s.volts * s.amps)
  assert.equal((Math.max(...power) / 1e3).toFixed(1), '3.8')
  const base = p.closing.filter((s) => s.volts > 0.1 * KNOWN.bus && s.amps > 0.1 * p.amps[0])
  assert.equal(((base[base.length - 1].t - base[0].t) * 1e9).toFixed(0), '10')
  assert.equal((0.5 * 3.8e3 * 10e-9 * 1e6).toFixed(0), '19')
  assert.equal((((18.6 + 12.0) * 1e-6) * 100e3).toFixed(1), '3.1')
  assert.equal(p.heat.total.toFixed(1), '6.5')
  assert.deepEqual([(125 - 45) / 10, 45 + 6.5 * 10], [MOST_HEAT, 110])

  /** Charge from gate to drain while the voltage goes, and what the driver gives at that gate voltage. */
  const miller = (ohm: number) => {
    const d = DEVICES.si650
    const n = d.ohm / ohm
    const swing = ((d.gd[0] - d.gd[1]) * n) / (1 + Math.PI / 2)
    const plateau = d.wake + Math.sqrt((2 * p.amps[0]) / (d.kp * n))
    let charge = 0
    for (let v = 0; v < KNOWN.bus; v += 0.05) charge += 0.05 * (d.gd[0] * n - swing + swing * (v > plateau ? -Math.atan((v - plateau) / 2) : Math.tanh((plateau - v) / 2)))
    const amps = (d.on - plateau) / d.gate
    return [(charge * 1e9).toFixed(1), amps.toFixed(2), Math.round((charge / amps) * 1e9)]
  }
  assert.deepEqual(miller(0.12), ['8.4', '0.53', 16])
  assert.deepEqual(miller(0.03), ['32.8', '0.55', 60])
  const large = periodOf({ ...KNOWN, ohm: 0.03 }).heat
  assert.equal((large.closing + large.opening).toFixed(1), '9.4')

  const own = 2 * DIODE.c0 * (Math.sqrt(1 + KNOWN.bus / DIODE.bend) - 1)
  assert.deepEqual([(own * 1e9).toFixed(0), (own * KNOWN.bus * 1e6).toFixed(0)], ['15', '6'])
  assert.equal((200e-9 * 400 * 100e3).toFixed(1), '8.0')
  assert.equal(Math.floor(p.heat.total + 8 / 2), 10)

  const high = periodOf(atRating('si650'))
  assert.deepEqual([HIGHEST_BUS, high.peak.toFixed(0), (high.peak - HIGHEST_BUS).toFixed(0), (496 / SHARE).toFixed(0)], [440, '496', '56', '620'])
  const fast = (kind: Kind) => periodOf({ ...KNOWN, kind, f: 200e3 }).heat.total.toFixed(1)
  assert.deepEqual([fast('si650'), fast('sic650')], ['9.8', '6.6'])
  const quick = periodOf({ ...KNOWN, f: 200e3 })
  const more = (quick.heat.closing + quick.heat.opening) / (p.heat.closing + p.heat.opening)
  assert.ok(more > 2 && more < 2.15 && quick.amps[0] > p.amps[0])
  const tall = periodOf({ ...KNOWN, ...NEW_JOBS[1][0], kind: 'sic1200' })
  assert.deepEqual([tall.setting.bus, (tall.peak - 880).toFixed(0), tall.peak.toFixed(0), SHARE * 1200, SHARE * 1200 - 880], [880, '52', '932', 960, 80])
})
