import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FREQUENCY, look, LOW, settled, TALL, type Part } from '../../src/games/inductor-design/physics.ts'
import { CORE, pull } from '../../src/games/magnetics-basics/physics.ts'
import { acFactor, currentFor, fluxAt, fluxSwing, fullAt, inductance, packing, saturation, valley } from '../../src/games/magnetics/physics.ts'

type Run = { turns: number; gap: number; amps: number; low: number; peak: number; flux: number }
type Point = Run & { core: 'TALL' | 'LOW'; vac: number; share: number; celsius: number }
type Loss = Omit<Part, 'core'> & { core: 'TALL' | 'LOW'; vac: number; celsius: number; iron: number; copper: number; factor: number }
const reference: { winch: Run[]; boost: Point[]; losses: Loss[] } = JSON.parse(
  readFileSync(new URL('./reference.json', import.meta.url), 'utf8'),
)
const CORES = { TALL, LOW }
const close = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got}, reference ${want}`)

test('current peaks of the winch supply match ngspice, saturated or not', () => {
  for (const r of reference.winch) {
    const p = pull(r, r.amps)
    const name = `${r.turns} turns, ${r.gap * 1e3} mm, ${r.amps} A`
    close(p.peak, r.peak, 0.02, name)
    assert.ok(Math.abs(p.flux - r.flux) < 0.006, `${name}: ${p.flux} T, reference ${r.flux}`)
  }
})

test('current peaks of the PFC inductor match ngspice along the mains wave, cold and hot', () => {
  for (const r of reference.boost) {
    const core = CORES[r.core]
    const volts = Math.SQRT2 * r.vac * r.share
    const swing = fluxSwing(core, r.turns, volts, (1 - volts / 400) / FREQUENCY)
    const top = valley(core, r.turns, r.gap, r.amps, swing, r.celsius) + swing
    close(currentFor(core, r.turns, r.gap, top, r.celsius), r.peak, 0.02, JSON.stringify(r))
  }
})

test('losses match an independent calculation', () => {
  for (const r of reference.losses) {
    const part = { ...r, core: CORES[r.core] }
    const l = look(part, r.vac, r.celsius)
    close(l.iron, r.iron, 0.075, `core loss, ${r.turns} turns`)
    // The reference takes a coil that never saturates. A full core adds some ripple to that.
    close(l.copper, r.copper, l.fill < 0.8 ? 0.005 : 0.02, `copper loss, ${r.turns} turns, ${r.wire * 1e3} mm`)
    close(acFactor(part.core, r.turns, r.wire, FREQUENCY, r.celsius), r.factor, 0.01, 'resistance at 100 kHz')
  }
})

test('more turns fill the core sooner at a fixed current, and later at a fixed voltage and time', () => {
  assert.ok(fluxAt(CORE, 20, 0.5e-3, 3) > fluxAt(CORE, 12, 0.5e-3, 3))
  assert.ok(fluxSwing(CORE, 20, 5, 6e-6) < fluxSwing(CORE, 12, 5, 6e-6))
})

test('energy at the edge of saturation depends on the gap, not on the turns', () => {
  const energy = (turns: number, gap: number) => {
    const b = saturation() - 0.05
    const amps = currentFor(CORE, turns, gap, b)
    return (turns * CORE.area * b * amps) / 2
  }
  close(energy(30, 0.5e-3), energy(10, 0.5e-3), 1e-9, 'energy')
  assert.ok(energy(12, 0.5e-3) > 10 * energy(12, 0))
})

test('at the full mark the inductance is half of what it was, with or without a gap', () => {
  for (const gap of [0, 0.2e-3, 1e-3]) {
    const b = fullAt(CORE, gap)
    const slope = (currentFor(CORE, 12, gap, b + 1e-5) - currentFor(CORE, 12, gap, b - 1e-5)) / 2e-5
    close((12 * CORE.area) / slope, inductance(CORE, 12, gap) / 2, 0.02, `gap ${gap * 1e3} mm`)
  }
})

test('hot ferrite saturates earlier', () => {
  assert.ok(saturation(100) < saturation(25) - 0.08)
})

test('wire that does not fit is refused', () => {
  assert.deepEqual(packing(LOW, 24, 2e-3), { perLayer: 8, layers: 3, room: 3, fits: true })
  assert.equal(packing(LOW, 25, 2e-3).fits, false)
})

test('fewer turns raise the peak and the core loss, more turns the copper loss', () => {
  const at = (turns: number) => {
    // The thickest wire that fits, and enough gap for the current.
    let wire = 4e-3
    while (!packing(TALL, turns, wire).fits) wire -= 1e-4
    return look({ core: TALL, turns, gap: 3e-3, wire }, 176, 90)
  }
  const [few, some, many] = [16, 27, 40].map(at)
  assert.ok(few.peak > some.peak && some.peak > many.peak)
  assert.ok(few.iron > some.iron && some.iron > many.iron)
  assert.ok(few.copper < some.copper && many.copper > 1.8 * some.copper)
  assert.ok(settled({ core: TALL, turns: 22, gap: 2e-3, wire: 2e-3 }, 176) < 100)
})
