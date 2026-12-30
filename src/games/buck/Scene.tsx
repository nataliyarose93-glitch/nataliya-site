import { useMemo, type ReactNode } from 'react'
import type { Mood } from '../how-smps-works/art'
import { ease, useReducedMotion, useSim } from '../kit/hooks'
import { Pause } from '../kit/Pause'
import { Scope, type Lane } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { Board, volts, type Now } from './Board'
import { Boat, type Rig } from './Boat'
import {
  climb, coilAmps, coilAmpsAt, currentsOf, faultAt, flowOf, inside, isOn, nodeVolts, outputVolts, PERIOD, RATED, resultOf, works,
  type Kind, type Layout, type Result, type Spot, type Target,
} from './physics'

export const SPAN = 3 * PERIOD
/** Seconds of play per cycle. */
export const SLOW = 2.5
const SWEEP = (SLOW * SPAN) / PERIOD
/** Dots per cycle. A whole number, so that nothing jumps when the screen starts over. */
const DOTS = 6
/** Far off the screen: how high a spike goes depends on what breaks first. */
const SPIKE = 1000

export type Setting = { parts: Layout; turned: boolean; vin: number; duty: number }

const RIGS: Record<string, Rig> = { buck: 'dive', boost: 'fly', inverting: 'drill' }
const STATES: Record<Result, [on: string, off: string]> = {
  buck: ['开关通：电池送电，线圈存能', '开关断：线圈放能，不用电池'],
  boost: ['开关通：线圈存能，小船靠电容', '开关断：线圈和电池一起往上推'],
  inverting: ['开关通：线圈存能，小船靠电容', '开关断：线圈放能，把输出往下拉'],
  spark: ['开关通：线圈存能', '开关断：线圈的电流没有路走'],
  short: ['电池的正负极接到一起了', '电池的正负极接到一起了'],
  dead: ['没有电流', '没有电流'],
}

type Line = [number, number][]
type Trace = { on: Line[]; off: Line[] }
type Waves = { node: Trace; coil: Trace; out: Line; onTimes: { from: number; to: number }[] }

/** The three waveforms from 0 to `until`. */
function wavesOf({ parts, turned, vin, duty }: Setting, until: number): Waves {
  const kind = resultOf(parts, turned)
  const w: Waves = { node: { on: [], off: [] }, coil: { on: [], off: [] }, out: [], onTimes: [] }
  const cut = (line: Line): Line => {
    const out: Line = []
    for (const [i, [t, v]] of line.entries()) {
      if (t <= until) out.push([t, v])
      else if (i > 0 && line[i - 1][0] < until) {
        const [t0, v0] = line[i - 1]
        out.push([until, v0 + ((v - v0) * (until - t0)) / (t - t0)])
      }
    }
    return out
  }
  const add = (trace: Trace, on: boolean, line: Line) => {
    const seen = cut(line)
    if (seen.length > 1) trace[on ? 'on' : 'off'].push(seen)
  }

  if (!works(kind)) {
    const half = PERIOD / 2
    const { volts: out } = faultAt(parts, turned, 0)
    if (kind !== 'dead') w.onTimes.push({ from: 0, to: half })
    w.out = cut([[0, out], [SPAN, out]])
    const at = (t: number) => faultAt(parts, turned, t)
    const { node, coil } = at(0)
    if (node === undefined || coil === undefined) return w
    const before = half * (1 - 1e-9)
    add(w.node, true, [[0, node], [before, node]])
    add(w.coil, true, [[0, coil], [before, at(before).coil!]])
    if (kind === 'spark') {
      add(w.node, false, [[half, node], [half, parts.low === 'coil' ? -SPIKE : SPIKE]])
      add(w.coil, false, [[half, at(before).coil!], [half, 0]])
    } else {
      add(w.node, false, [[half, node], [SPAN, node]])
      add(w.coil, false, [[half, at(half).coil!], [SPAN, at(SPAN).coil!]])
    }
    return w
  }

  const [high, low] = [nodeVolts(kind, vin, duty, true), nodeVolts(kind, vin, duty, false)]
  const [mean, half] = [coilAmps(kind, vin, duty), climb(kind, vin, duty) / 2]
  for (let from = 0; from < SPAN * (1 - 1e-9); from += PERIOD) {
    const mid = from + duty * PERIOD
    const to = from + PERIOD
    w.onTimes.push({ from, to: mid })
    add(w.node, true, [...(from ? [[from, low] as [number, number]] : []), [from, high], [mid, high]])
    add(w.node, false, [[mid, high], [mid, low], [to, low]])
    add(w.coil, true, [[from, mean - half], [mid, mean + half]])
    add(w.coil, false, [[mid, mean + half], [to, mean - half]])
  }
  const out = outputVolts(kind, vin, duty)
  w.out = cut([[0, out], [SPAN, out]])
  return w
}

type Props = {
  setting: Setting
  live: boolean
  powered: boolean
  /** How far the picture has been drawn, while it is drawn for the first time. */
  shown?: number
  target: Target
  /** Volts on the two voltage lanes, and amps on the one between them. */
  range: [number, number]
  amps: [number, number]
  /** Says in numbers what follows from what. */
  notes?: boolean
  /** An earlier picture. Dashed behind this one, or in its place while there is no power. */
  ghost?: Setting & { name: string }
  mood?: Mood
  bang?: 'battery' | 'capacitor' | Spot
  locked?: Spot[]
  onSwap?: (a: Spot, b: Spot) => void
}

/** The circuit and its waveforms at the same moment. */
export function Scene({ setting, live, powered, shown = SPAN, target, range, amps, notes = true, ghost, mood, bang, locked, onSwap }: Props) {
  const { parts, turned, vin, duty } = setting
  const drawing = shown < SPAN
  const head = usePlayhead(live && powered && !drawing, SPAN, SWEEP)
  const still = useReducedMotion()
  const result = resultOf(parts, turned)
  const kind = works(result) ? result : undefined
  const at = drawing ? shown : head.at
  const on = result !== 'dead' && (kind ? isOn(at, duty) : at < PERIOD / 2)
  const out = !powered ? 0 : kind ? outputVolts(kind, vin, duty) : faultAt(parts, turned, at).volts

  const { boat, time } = useSim(live, () => ({ boat: out, time: 0 }), (s, dt) => {
    s.boat = ease(s.boat, out, dt, 0.35)
    s.time += dt
  })

  const flow = flowOf(parts, turned)
  let now: Now | undefined
  if (powered && !(result === 'spark' && !on)) {
    const fault = kind ? undefined : faultAt(parts, turned, at)
    const coil = kind ? coilAmpsAt(kind, vin, duty, at) : fault?.coil
    // Some hundred amps through nothing but wire. The dots stop at their largest size anyway.
    const through = result === 'short' ? 100 : (coil ?? 0)
    now = {
      on,
      amps: currentsOf(on || result === 'short' ? flow.on : flow.off, through, result === 'short' ? 0 : out),
      charge: (at / PERIOD) * DOTS * (result === 'short' ? 4 : 1),
      node: kind ? nodeVolts(kind, vin, duty, on) : fault?.node,
      coil,
      out,
    }
  }
  if (bang === 'battery' || bang === 'capacitor') now = undefined

  const picture = powered ? setting : ghost
  const behind = powered && ghost && (ghost.duty !== duty || ghost.vin !== vin) ? ghost : undefined
  const waves = useMemo(
    () => (picture ? wavesOf(picture, powered ? shown : SPAN) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- compared by value
    [picture?.parts, picture?.turned, picture?.vin, picture?.duty, powered, shown],
  )
  const old = useMemo(() => (behind ? wavesOf(behind, SPAN) : undefined), [behind])
  const floats = Math.round(boat * 10) / 10
  const swim = still || !powered ? 0 : Math.round(time * 12) / 12
  const rig = powered && kind ? RIGS[kind] : 'dive'
  const face: Mood = bang ? 'dead' : mood ?? (powered && kind && inside(out, target) ? 'happy' : powered && kind ? 'worried' : 'sleepy')

  // Closer in for ordinary settings. The dashed picture shrinks along, so the two stay comparable.
  const roof = powered && kind === 'boost' ? Math.max(range[1], 1.08 * nodeVolts(kind, vin, duty, false)) : range[1]
  const crest = powered && kind ? Math.max(amps[1], 1.05 * coilAmpsAt(kind, vin, duty, duty * PERIOD)) : amps[1]
  const fresh = !powered && ghost !== undefined && ghost.vin !== vin
  const lanes = useMemo(
    () => lanesOf({ fresh, waves, old, vin, target, range: [range[0], roof], amps: [amps[0], crest] }),
    [fresh, waves, old, vin, target, range, roof, amps, crest],
  )
  const text = noteOf(setting, kind)
  const label: Record<string, ReactNode> = powered && notes && kind && !drawing ? text : !powered && ghost ? { node: ghost.name } : {}
  const start = now && kind ? (on ? Math.floor(at / PERIOD) * PERIOD : (Math.floor(at / PERIOD) + duty) * PERIOD) : 0
  const state = powered ? STATES[result][on ? 0 : 1] : '还没通电'

  return (
    <div className="g-stage buck-stage">
      <div className="g-panel buck-bench">
        <p className={`buck-state${powered ? (on ? ' is-on' : ' is-off') : ''}`}>
          <span>{state}</span>
          {powered && !drawing && kind ? <Pause head={head} /> : null}
        </p>
        <Board
          parts={parts}
          turned={turned}
          battery={`${vin} V`}
          mood={face}
          now={now}
          hot={result === 'short'}
          bang={bang}
          locked={locked}
          onSwap={onSwap}
        />
      </div>
      <Scope
        span={SPAN}
        lanes={lanes.map((l) => ({ ...l, note: label[l.id] }))}
        columns={waves?.onTimes.filter((c) => !powered || c.from < shown).map((c) => ({ ...c, to: powered ? Math.min(c.to, shown) : c.to })) ?? NONE}
        playhead={powered ? { ...head, at } : undefined}
        flag={{ text: on ? '通' : '断', tone: on ? 'on' : 'off' }}
        dot={now?.coil === undefined ? undefined : {
          lane: 'coil',
          value: now.coil,
          since: kind ? { at: start, value: coilAmpsAt(kind, vin, duty, start + 1e-13) } : undefined,
        }}
        lit={kind ? { from: start, to: Math.min(shown, start + (on ? duty : 1 - duty) * PERIOD) } : undefined}
        summary={powered ? `${state}，输出 ${out.toFixed(1)} 伏` : ghost ? `${ghost.name}的波形` : '通电后才有波形'}
        foot={powered ? `慢放 ${(SLOW / PERIOD / 1e4).toFixed(0)} 万倍${drawing || !kind ? '' : ' · 按住波形，停在那一刻'}` : ghost ? `这是${ghost.name}的波形，通电才看得到新的` : '通电后，波形画在这里'}
        faded={!powered}
        overlay={(px, py) => (
          <>
            {bang && result === 'spark' ? (
              <path className="buck-spike" d={parts.low === 'coil' ? `M${px(PERIOD / 2)} ${py('node', vin)}V${py('node', range[0]) + 4}l-7 -9m7 9l7 -9` : `M${px(PERIOD / 2)} ${py('node', 0)}V${py('node', range[1]) - 6}l-7 9m7 -9l7 9`} />
            ) : null}
            <Boat
              x={px(SPAN) - 22}
              y={py('out', Math.max(range[0], Math.min(roof, floats)))}
              rig={rig}
              mood={face}
              turn={swim}
              size={0.4}
              smoke={bang !== undefined}
            />
          </>
        )}
      />
    </div>
  )
}

const NONE: { from: number; to: number }[] = []

/** Cause and effect, in the numbers of this setting. */
function noteOf({ vin, duty }: Setting, kind?: Kind): Record<string, ReactNode> {
  if (!kind) return {}
  const out = volts(outputVolts(kind, vin, duty))
  const node = nodeVolts(kind, vin, duty, false)
  return {
    node: kind === 'buck' ? `高 ${vin} V，宽 ${Math.round(duty * 100)}%` : `一断开，跳到 ${volts(node)}`,
    coil: `每次通 ${(duty * PERIOD * 1e6).toFixed(1)} µs → 爬高 ${climb(kind, vin, duty).toFixed(2)} A`,
    out: kind === 'buck' ? <>方波的平均 → <em>{out}</em></> : <>跟着跳的高度 → <em>{out}</em></>,
  }
}

type LaneProps = {
  /** The waves are those of another input. */
  fresh: boolean
  waves?: Waves; old?: Waves; vin: number; target: Target; range: [number, number]; amps: [number, number] }

function lanesOf({ fresh, waves, old, vin, target, range, amps }: LaneProps): Lane[] {
  const traces = (key: 'node' | 'coil'): Lane['traces'] => [
    ...(old ? [{ tone: 'guide' as const, lines: [...old[key].on, ...old[key].off], dashed: true }] : []),
    ...(waves ? [
      { tone: 'off' as const, lines: waves[key].off, fill: key === 'node' ? 0 : undefined },
      { tone: 'on' as const, lines: waves[key].on, fill: key === 'node' ? 0 : undefined },
    ] : []),
  ]
  return [
    {
      id: 'node',
      no: 1,
      title: '中间点的电压',
      share: 1.15,
      y: range,
      traces: traces('node'),
      draw: (px, py) => (
        <>
          <path className="buck-level" d={`M${px(0)} ${py(vin)}H${px(SPAN)}`} />
          <text className="s-text" x={px(SPAN) - 2} y={py(vin) - 4} textAnchor="end">{fresh ? '新的输入' : '输入'}</text>
        </>
      ),
    },
    { id: 'coil', no: 2, title: '线圈电流', share: 1, y: amps, traces: traces('coil') },
    {
      id: 'out',
      no: 3,
      title: '输出电压',
      share: 1.35,
      y: range,
      traces: old ? [{ tone: 'guide', lines: [old.out], dashed: true }] : [],
      draw: (px, py) => (
        <>
          <rect className="buck-sea" x={px(0)} width={px(SPAN) - px(0)} y={py(vin)} height={Math.max(0, py(range[0]) - py(vin) + 8)} />
          <rect className="buck-goal" x={px(0)} width={px(SPAN) - px(0)} y={py(target.to)} height={py(target.from) - py(target.to)} />
          <path className="buck-level" d={`M${px(0)} ${py(vin)}H${px(SPAN)}`} />
          {range[1] > RATED * 0.95 ? (
            <>
              <path className="buck-rated" d={`M${px(0)} ${py(RATED)}H${px(SPAN)}`} />
              <text className="s-text" x={px(0) + 4} y={py(RATED) + 13}>本例电容最多 {RATED} V</text>
            </>
          ) : null}
          {waves ? <path className="buck-out" d={waves.out.map(([t, v], i) => `${i ? 'L' : 'M'}${px(t)} ${py(v)}`).join('')} /> : null}
          <text className="s-text" x={px(0) + 4} y={py(vin) + (target.volts > vin || target.volts < 0 ? 13 : -4)}>海面：{fresh ? '新的输入' : '输入'} {vin} V</text>
          <text className="s-text is-limit" x={px(SPAN) - 48} y={target.volts > 0 ? py(target.from) + 13 : py(target.to) - 4} textAnchor="end">
            本例 {`${target.from} 到 ${target.to}`.replaceAll('-', '−')} V
          </text>
        </>
      ),
    },
  ]
}
