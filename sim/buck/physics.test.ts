import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ARMS, dotSize, JOINTS, PINS, RETURNS, WIRES, type Point } from '../../src/games/buck/board.ts'
import {
  BATTERY, coilAmps, coilAmpsAt, currentsOf, faultAt, flowOf, isOn, inside, KNOWN, LAYOUT_OF, LESSONS, LOAD_OHMS, LONGEST, NEW_INPUTS,
  nodeVolts, outputVolts, PERIOD, RATED, resultOf, SHORTEST, TARGETS, troubleOf, WANTED, FIRST_DUTY, HALF_ON,
  type Kind, type Layout, type Part, type Result, type Spot,
} from '../../src/games/buck/physics.ts'

type Arms = Record<Spot, number>
type Arrangement = {
  parts: Part[]; turned: boolean; volts: number; battery_amps: number; spike: number
  netlist: [string, string, string][]; on: Arms; off: Arms
}
type Run = { kind: Kind; vin: number; duty: number; volts: number; coil: number; lowest: number }
type Moment = Arms & { phase: number; node: number; coil: number; volts: number }
type Wave = { kind: Kind; vin: number; duty: number; samples: Moment[] }
type Start = { parts: Part[]; turned: boolean; samples: Moment[] }
const ref: { arrangements: Arrangement[]; points: Run[]; waves: Wave[]; starts: Start[] } = JSON.parse(
  readFileSync(new URL('./reference.json', import.meta.url), 'utf8'),
)

const SPOTS: Spot[] = ['in', 'out', 'low']
const layoutOf = ({ parts }: { parts: Part[] }) => ({ in: parts[0], out: parts[1], low: parts[2] }) as Layout

const simulated = (a: Arrangement): Result =>
  a.battery_amps > 50 ? 'short'
  : Math.abs(a.volts) < 0.01 ? 'dead'
  : a.spike > 200 ? 'spark'
  : a.volts < 0 ? 'inverting'
  : a.volts > 12 ? 'boost'
  : 'buck'

for (const a of ref.arrangements) {
  const name = `${a.parts.join(', ')}${a.turned ? ', valve turned' : ''}`
  test(`${name} ends as in ngspice`, () => assert.equal(resultOf(layoutOf(a), a.turned), simulated(a)))

  // The game never offers the turned valve in the other arrangements.
  if (!a.turned || a.parts[2] === 'coil')
    test(`${name}: the current drawn is the current in ngspice`, () => {
      const flow = flowOf(layoutOf(a), a.turned)
      const result = resultOf(layoutOf(a), a.turned)
      const sign = (amps: number) => (Math.abs(amps) < 0.05 ? undefined : Math.sign(amps))
      for (const s of SPOTS) {
        // A trickle joins the short circuit from the load side. It is not drawn.
        if (result === 'short' && s === 'out') continue
        assert.equal(flow.on[s], sign(a.on[s]), `${s}, switch on`)
        if (result !== 'short' && result !== 'spark') assert.equal(flow.off[s], sign(a.off[s]), `${s}, switch off`)
      }
    })
}

for (const p of ref.points)
  test(`${p.kind} from ${p.vin} V at duty ${p.duty} matches ngspice`, () => {
    assert.ok(p.lowest > 0, 'coil current never stops')
    const volts = outputVolts(p.kind, p.vin, p.duty)
    assert.ok(Math.abs(volts - p.volts) < 0.06 + 0.001 * Math.abs(p.volts), `got ${volts} V, ngspice ${p.volts} V`)
    const amps = coilAmps(p.kind, p.vin, p.duty)
    assert.ok(Math.abs(amps - p.coil) < 0.01 + 0.002 * p.coil, `got ${amps} A, ngspice ${p.coil} A`)
  })

/* —— The waveforms —— */

const near = (got: number, want: number, by: number, what: string) =>
  assert.ok(Math.abs(got - want) <= by, `${what}: got ${got}, ngspice ${want}`)

for (const { kind, vin, duty, samples } of ref.waves)
  test(`${kind} from ${vin} V at duty ${duty}: node, coil and every current through the cycle match ngspice`, () => {
    for (const s of samples) {
      const t = s.phase * PERIOD
      const on = isOn(t, duty)
      const volts = outputVolts(kind, vin, duty)
      const coil = coilAmpsAt(kind, vin, duty, t)
      near(nodeVolts(kind, vin, duty, on), s.node, 0.1, `node at ${s.phase}`)
      near(coil, s.coil, 0.01, `coil at ${s.phase}`)
      const flow = flowOf(LAYOUT_OF[kind], kind === 'inverting')
      const amps = currentsOf(on ? flow.on : flow.off, coil, volts)
      for (const arm of SPOTS) near(amps[arm], s[arm], 0.01, `${arm} at ${s.phase}`)
      near(amps.capacitor, s.out - s.volts / LOAD_OHMS, 0.01, `capacitor at ${s.phase}`)
    }
  })

for (const a of ref.starts) {
  const result = resultOf(layoutOf(a), a.turned)
  if (!['spark', 'short', 'dead'].includes(result) || (a.turned && a.parts[2] !== 'coil')) continue
  test(`${a.parts.join(', ')}${a.turned ? ', valve turned' : ''}: the first cycle on the scope is the one in ngspice`, () => {
    for (const s of a.samples) {
      // From here on a real switch is gone. ngspice has one that cannot break.
      if (result === 'spark' && s.phase > 0.5) continue
      const at = faultAt(layoutOf(a), a.turned, s.phase * PERIOD)
      near(at.volts, s.volts, 0.05, 'output')
      if (at.node !== undefined) near(at.node, s.node, 0.05, 'node')
      if (at.coil !== undefined) near(at.coil, s.coil, 0.03, 'coil')
      if (result !== 'spark') continue
      const amps = currentsOf(flowOf(layoutOf(a), a.turned).on, at.coil!, at.volts)
      for (const arm of SPOTS) near(amps[arm], s[arm], 0.08, arm)
    }
  })
}

/* —— The tasks —— */

const settings = Array.from({ length: Math.round((LONGEST - SHORTEST) * 100) + 1 }, (_, i) => SHORTEST + i / 100)
const solves = (kind: Kind, vin: number, target: typeof WANTED) => settings.filter((d) => !troubleOf(kind, vin, d, target))

test('round 1: every arrangement ends well inside its target', () => {
  for (const kind of ['buck', 'boost', 'inverting'] as const) {
    const [volts, t] = [outputVolts(kind, BATTERY, HALF_ON), TARGETS[kind]]
    assert.ok(volts > t.from + 0.3 && volts < t.to - 0.3, `${kind} ${volts}`)
  }
})

test('round 2: the target is not where the slider starts, and has room on both sides', () => {
  for (const { kind, target } of LESSONS) {
    assert.ok(!inside(outputVolts(kind, BATTERY, FIRST_DUTY), target))
    assert.ok(solves(kind, BATTERY, target).length >= 3, kind)
    for (const end of [SHORTEST, LONGEST]) assert.ok(troubleOf(kind, BATTERY, end, target))
    // What round 3 shows as the last picture did solve this one.
    assert.equal(troubleOf(kind, KNOWN[kind as 'buck' | 'boost'].vin, KNOWN[kind as 'buck' | 'boost'].duty, target), undefined)
  }
})

test('round 3: only one wiring can do it, neither old setting fits, and the rule from round 2 does', () => {
  NEW_INPUTS.forEach((inputs, i) => {
    const [good, bad] = i === 0 ? (['buck', 'boost'] as const) : (['boost', 'buck'] as const)
    for (const vin of inputs) {
      assert.equal(solves(bad, vin, WANTED).length, 0)
      for (const d of settings) assert.ok(['never', 'burst'].includes(troubleOf(bad, vin, d, WANTED)!))
      assert.ok(solves(good, vin, WANTED).length >= 5, `${good} from ${vin} V`)
      assert.ok(troubleOf(good, vin, KNOWN[good].duty, WANTED), `${good} from ${vin} V at the old setting`)
      assert.ok(troubleOf(good, vin, HALF_ON, WANTED), 'the slider does not start on the answer')
      const rule = good === 'buck' ? WANTED.volts / vin : 1 - vin / WANTED.volts
      assert.equal(troubleOf(good, vin, rule, WANTED), undefined, `${good} from ${vin} V by the rule`)
    }
  })
})

test('above its rating the capacitor bursts, whatever was wanted', () => {
  assert.ok(outputVolts('boost', BATTERY, LONGEST) > RATED)
  assert.equal(troubleOf('boost', BATTERY, LONGEST, LESSONS[1].target), 'burst')
})

/* —— The drawing —— */

test('a larger current never has smaller dots, and no current has none', () => {
  assert.equal(dotSize(0), 0)
  const largest = coilAmpsAt('boost', BATTERY, LONGEST, LONGEST * PERIOD)
  let last = 0
  for (let a = 0.01; a < largest; a *= 1.05) {
    assert.ok(dotSize(a) > last, `${a} A`)
    assert.equal(dotSize(-a), dotSize(a))
    last = dotSize(a)
  }
})

const on = ([x, y]: Point, [[ax, ay], [bx, by]]: [Point, Point]) =>
  (bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
  x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && y >= Math.min(ay, by) && y <= Math.max(ay, by)
const touches = (p: Point, wire: Point[]) => wire.slice(1).some((b, i) => on(p, [wire[i], b]))
const ends = (wire: Point[]) => [wire[0], wire[wire.length - 1]]

/** Wires that touch at an end belong together. */
function groups() {
  const group = WIRES.map((_, i) => i)
  for (let i = 0; i < WIRES.length; i++)
    for (let j = 0; j < WIRES.length; j++)
      if (ends(WIRES[i]).some((p) => touches(p, WIRES[j]))) {
        const [from, to] = [group[i], group[j]]
        group.forEach((g, k) => {
          if (g === from) group[k] = to
        })
      }
  return (p: Point) => new Set(WIRES.flatMap((w, i) => (touches(p, w) ? [group[i]] : [])))
}

for (const a of ref.arrangements)
  test(`every connection on the board is the one simulated: ${a.parts.join(', ')}${a.turned ? ', valve turned' : ''}`, () => {
    const groupAt = groups()
    const net = new Map<number, string>()
    a.netlist.forEach(([part, from, to]) => {
      const spot = SPOTS[a.parts.indexOf(part as Part)] ?? part
      const pins = PINS[spot as keyof typeof PINS]
      const nets = part === 'valve' && a.turned ? [to, from] : [from, to]
      pins.forEach((pin, k) => {
        const at = [...groupAt(pin)]
        assert.equal(at.length, 1, `${part} pin ${k} touches one group of wires`)
        assert.equal(net.get(at[0]) ?? nets[k], nets[k], `${part} pin ${k}`)
        net.set(at[0], nets[k])
      })
    })
    assert.equal(net.size, 4)
    assert.equal(new Set(net.values()).size, 4, 'no two nodes are joined')
  })

test('the moving current follows the wires and has a dot at every joint', () => {
  const steps = (path: Point[]) => path.slice(1).map((b, i): [Point, Point] => [path[i], b])
  const drawn = [...WIRES.flatMap(steps), ...Object.values(PINS)]
  for (const [a, b] of [...Object.values(ARMS), ...Object.values(RETURNS)].flatMap(steps)) {
    const [dx, dy] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]
    for (let p: Point = [...a]; p[0] !== b[0] || p[1] !== b[1]; p = [p[0] + dx, p[1] + dy])
      assert.ok(drawn.some((s) => on(p, s)), `nothing drawn at ${p}`)
  }
  for (const wire of WIRES)
    for (const p of ends(wire)) {
      const middle = WIRES.some((w) => w !== wire && touches(p, w) && !ends(w).some(([x, y]) => x === p[0] && y === p[1]))
      if (middle) assert.ok(JOINTS.some(([x, y]) => x === p[0] && y === p[1]), `no dot at ${p}`)
    }
})

test('the worked example on the page: the on-times by the formula, and what the game reads there', () => {
  for (const [kind, vin, duty, reads] of [['buck', 18, 0.67, '11.9'], ['boost', 9, 0.25, '11.6']] as const) {
    const rule = kind === 'buck' ? WANTED.volts / vin : 1 - vin / WANTED.volts
    assert.equal(rule.toFixed(2), duty.toFixed(2))
    assert.equal(outputVolts(kind, vin, duty).toFixed(1), reads)
    assert.ok(NEW_INPUTS.flat().includes(vin) && inside(outputVolts(kind, vin, duty), WANTED))
  }
  assert.equal(RATED - BATTERY / (1 - 0.75), 2)
})
