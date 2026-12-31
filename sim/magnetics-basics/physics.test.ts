import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BOARD, CORE_BOX, FLOWS, JOINTS, LOOPS, PINS, WIRES } from '../../src/games/magnetics-basics/board.ts'
import {
  curve, DUTY, GAP, KNOWN, MELON, NEW_JOBS, PIANO, PIANO_TURNS, SAFE_FILL, SPAN, SPIKY_TURNS, STRETCHES, troubleOf, TURNS, view, type Rig,
} from '../../src/games/magnetics-basics/level.ts'
import { fullAt, inductance } from '../../src/games/magnetics/physics.ts'
import { CORE, pull } from '../../src/games/magnetics-basics/physics.ts'
import { dotted, passes, sameConnections, type Netlist } from '../drawing.ts'

type Run = Rig & { volts: number; mean: number; low: number; peak: number; flux: number; motor_ripple: number }
const ref: { netlist: Netlist; points: Run[] } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url), 'utf8'))

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got / want - 1) <= share, `${what}: got ${got}, ngspice ${want}`)
const nameOf = (r: Rig) => `${r.turns} turns, ${r.gap} mm, ${r.amps} A`
const times = Array.from({ length: 6000 }, (_, i) => ((i + 0.5) / 6000) * SPAN)

/* —— The whole circuit, with real switches —— */

for (const r of ref.points)
  test(`the current and the core match the full circuit in ngspice: ${nameOf(r)}`, () => {
    // The switches take a little voltage, so the motor gets slightly less than it asks for.
    near(r.volts, 5, 0.04, 'motor voltage')
    const v = view({ ...r, amps: r.mean })
    near(v.peak, r.peak, 0.01, 'highest current')
    assert.ok(Math.abs(v.fill - r.flux / fullAt(CORE, r.gap / 1e3)) < 0.005, 'how full the core gets')
    const low = Math.min(...times.map((t) => v.at(t).amps))
    assert.ok(Math.abs(low - r.low) < 0.02 * r.peak, `lowest current ${low}, ngspice ${r.low}`)
  })

test('the capacitor takes the ripple, so the motor is drawn with a steady current', () => {
  for (const r of ref.points) assert.ok(r.motor_ripple < 0.04, nameOf(r))
})

/* —— What the player sees —— */

test('the current rises while the upper switch is on, falls while it is off, and averages what the motor needs', () => {
  assert.ok(Math.abs(STRETCHES.reduce((sum, s) => sum + s.to - s.from, 0) - SPAN) < 1e-12)
  near(STRETCHES.filter((s) => s.on).reduce((sum, s) => sum + s.to - s.from, 0) / SPAN, DUTY, 1e-6, 'share of the time on')
  for (const rig of [{ turns: 8, gap: 0, amps: 0.3 }, { turns: 24, gap: 0, amps: 0.3 }, KNOWN]) {
    const v = view(rig)
    for (const { from, to, on } of STRETCHES) {
      const [a, b] = [0.3, 0.7].map((k) => v.at(from + (to - from) * k))
      assert.equal(b.amps > a.amps, on)
      assert.equal(b.fill > a.fill, on)
    }
    near(times.reduce((sum, t) => sum + v.at(t).amps, 0) / times.length, rig.amps, 0.01, 'average')
    near(Math.max(...times.map((t) => v.at(t).amps)), v.peak, 0.01, 'peak')
  }
})

test('the dot on the waveform lies on the curve of the core', () => {
  for (const rig of [{ turns: 24, gap: 0, amps: 0.3 }, KNOWN]) {
    const v = view(rig)
    for (const t of times.filter((_, i) => i % 500 === 0)) {
      const { amps, fill } = v.at(t)
      const [[, onCurve]] = curve(rig, fill, fill, 1)
      near(amps, onCurve, 1e-9, 'current')
    }
  }
})

test('what the two guesses say: more turns make the spike higher, a gap makes the core harder to fill', () => {
  const at = (turns: number) => view({ turns, gap: 0, amps: MELON.amps })
  assert.ok(at(SPIKY_TURNS).fill > 1 && at(SPIKY_TURNS * 2).fill > at(SPIKY_TURNS).fill)
  assert.ok(at(SPIKY_TURNS * 2).peak > 1.3 * at(SPIKY_TURNS).peak)
  const amps = (gap: number) => curve({ turns: PIANO_TURNS, gap }, 1, 1, 1)[0][1]
  assert.ok(amps(0.4) > 10 * amps(0))
  const wide = (gap: number) => { const v = view({ ...KNOWN, gap }); return v.peak - v.at(1e-6).amps }
  assert.ok(wide(1) > wide(0.6) && wide(0.6) > wide(0.4), 'and the ripple grows with it')
})

/* —— The tasks —— */

const turns = Array.from({ length: TURNS.max - TURNS.min + 1 }, (_, i) => TURNS.min + i)
const gaps = Array.from({ length: Math.round(GAP.max / GAP.step) + 1 }, (_, i) => i * GAP.step)
const melon = (n: number) => troubleOf({ turns: n, gap: 0, amps: MELON.amps }, MELON.limit)
const piano = (gap: number) => troubleOf({ turns: PIANO_TURNS, gap, amps: PIANO.amps }, PIANO.limit)

test('every task can be solved, and both ends of the slider fail for their own reason', () => {
  const share = (all: (string | undefined)[]) => all.filter((t) => !t).length / all.length
  const checks: [string, (string | undefined)[], string, string][] = [
    ['melon', turns.map(melon), 'ripple', 'full'],
    ['piano', gaps.map(piano), 'full', 'ripple'],
    ...NEW_JOBS.map((j): [string, (string | undefined)[], string, string] => [
      j.cargo, gaps.map((gap) => troubleOf({ turns: j.turns, gap, amps: j.amps }, j.limit)), 'full', 'ripple',
    ]),
  ]
  for (const [name, all, first, last] of checks) {
    assert.equal(all[0], first, name)
    assert.equal(all[all.length - 1], last, name)
    assert.ok(share(all) > 0.09 && share(all) < 0.35, `${name}: ${share(all)}`)
    if (name === 'car' || name === 'fridge') assert.ok(share(all) < 0.2, `${name}: ${share(all)}`)
  }
})

test('nothing that passes fills the hot core beyond the margin', () => {
  const rigs: [Rig, number][] = [
    ...turns.map((n): [Rig, number] => [{ turns: n, gap: 0, amps: MELON.amps }, MELON.limit]),
    ...gaps.flatMap((gap) => [{ turns: PIANO_TURNS, ...PIANO }, ...NEW_JOBS].map((j): [Rig, number] => [{ turns: j.turns, gap, amps: j.amps }, j.limit])),
  ]
  for (const [rig, limit] of rigs) {
    if (troubleOf(rig, limit)) continue
    assert.ok(view(rig).fill <= SAFE_FILL && view(rig).peak <= limit, nameOf(rig))
  }
})

test('a full core that still lifts burns the switch with one or two tenths more load', () => {
  const rigs: [Rig, number][] = [
    ...turns.map((n): [Rig, number] => [{ turns: n, gap: 0, amps: MELON.amps }, MELON.limit]),
    ...gaps.flatMap((gap) => [{ turns: PIANO_TURNS, ...PIANO }, ...NEW_JOBS].map((j): [Rig, number] => [{ turns: j.turns, gap, amps: j.amps }, j.limit])),
  ]
  const full = rigs.filter(([rig, limit]) => troubleOf(rig, limit) === 'margin' && view(rig).fill > 1)
  assert.ok(full.length > 5)
  for (const [rig, limit] of full) assert.ok(view({ ...rig, amps: rig.amps * 1.2 }).peak > limit, nameOf(rig))
})

test('the last round follows from the one before: scale the gap with current times turns', () => {
  assert.equal(piano(KNOWN.gap), undefined)
  for (const { turns: n, amps, limit, cargo } of NEW_JOBS) {
    const passes = (gap: number) => !troubleOf({ turns: n, gap, amps }, limit)
    assert.ok(!passes(KNOWN.gap), `${cargo}: the old gap no longer works`)
    const scaled = (KNOWN.gap * n * amps) / (KNOWN.turns * KNOWN.amps)
    const nearest = Math.round(scaled / GAP.step) * GAP.step
    assert.ok([scaled, nearest, nearest - GAP.step].every(passes), `${cargo}: ${scaled}`)
  }
})

test('the worked example on the page', () => {
  const { turns: n, gap, amps } = KNOWN
  assert.deepEqual([n, gap, amps, CORE.area], [12, 0.35, 4, 20e-6])
  const henries = inductance(CORE, n, gap / 1e3)
  assert.equal((henries * 1e6).toFixed(1), '11.3')
  assert.equal(((5 * 5.8) / (12 * 20)).toFixed(2), '0.12')
  assert.equal(((5 * 5.8) / 11.3).toFixed(1), '2.6')
  assert.equal((amps + 2.6 / 2).toFixed(1), view(KNOWN).peak.toFixed(1))
  assert.equal(((11.3 * 5.3) / (12 * 20)).toFixed(2), '0.25')
  assert.equal(pull({ turns: n, gap: gap / 1e3 }, amps).flux.toFixed(2), '0.25')
  assert.equal(fullAt(CORE, gap / 1e3).toFixed(2), '0.36')
  assert.equal(fullAt(CORE, 0).toFixed(2), '0.32')
  assert.equal((view(KNOWN).fill * 100).toFixed(0), '70')
  const heavier = view({ ...KNOWN, amps: 4.4 })
  assert.deepEqual([heavier.peak.toFixed(1), (heavier.fill * 100).toFixed(0)], ['5.7', '75'])
  const shut = view({ ...KNOWN, gap: 0 }).peak
  assert.ok(shut > 20 && shut < 30)
  // Twice the turns: four times the inductance, so about twice the flux at the same current.
  near(inductance(CORE, 2 * n, gap / 1e3), 4 * henries, 1e-9, 'inductance')
})

/* —— The drawing —— */

test('every connection in the circuit is the one simulated', () => {
  sameConnections(PINS, WIRES, ref.netlist)
  dotted(WIRES, JOINTS)
})

test('the current drawn passes the conducting switch and not the other', () => {
  const through = (path: (typeof LOOPS)['on']) => passes(path, PINS, WIRES)
  assert.deepEqual(through(LOOPS.on), ['battery', 'coil', 'load', 'upper'])
  assert.deepEqual(through(LOOPS.off), ['coil', 'load', 'lower'])
  assert.deepEqual(through(FLOWS.on), ['battery', 'coil', 'upper'])
  assert.deepEqual(through(FLOWS.off), ['coil', 'lower'])
  assert.deepEqual(through(FLOWS.capacitor), ['capacitor'])
  assert.deepEqual(through(FLOWS.load), ['load'])
})

test('the core hangs clear of every wire but the one that is wound round its top', () => {
  const { x, y, width, height, leg } = CORE_BOX
  assert.deepEqual(PINS.coil.map(([at]) => at), [x + leg, x + width - leg])
  assert.equal(PINS.coil[0][1], y + leg / 2 + 2)
  for (const [px, py] of WIRES.flat()) {
    assert.ok(px > 0 && px < BOARD.width && py > 0 && py < BOARD.height)
    if (py !== PINS.coil[0][1]) assert.ok(px < x - 10 || px > x + width + 10 || py > y + height + 10, `${px} ${py}`)
  }
})
