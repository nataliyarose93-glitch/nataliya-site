import { useMemo, type ReactNode } from 'react'
import { Bench } from '../kit/Bench'
import { Scope, type Lane } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { LinearCircuit, SwitchingCircuit, type Lamp } from './Circuit'
import { edges, F, lampAmps, newWatts, oldWatts, SPAN, SPIKE, stretches } from './level'

/** One sweep of the screen. */
const SWEEP = 8
const SLOWED = SWEEP / SPAN
/** Dots per second. A whole number per sweep, so that nothing jumps at its end. */
const DOTS = 18 / SWEEP

type Old = { oldCelsius: number; newCelsius: number }
type Props = {
  /** In percent. */
  duty: number
  vin: number
  lamp: Lamp
  live: boolean
  /** Highest voltage on the screen. */
  top?: number
  /** Without power nothing runs. `plan` shows the pulses that are set, `before` those of the last time. */
  waiting?: { plan: true } | { before: { duty: number; vin: number } }
  /** Which way the battery's voltage is going. */
  trend?: number
  /** Puts the old supply above, and the heat of both on the screen. */
  versus?: Old
}

const micros = (duty: number) => `${((duty / 100 / F) * 1e6).toFixed(1)} µs`

/** The circuit and its waveforms at the same moment. */
export function Scene({ duty, vin, lamp, live, top = 15, waiting, trend, versus }: Props) {
  const powered = !waiting
  const head = usePlayhead(live && powered, SPAN, SWEEP, 0.4e-6)
  const { at } = head
  const compared = versus !== undefined
  const now = stretches(duty / 100).findLast((s) => s.from <= at)!
  const { on } = now
  const before = waiting && 'before' in waiting ? waiting.before : undefined
  const state = !powered
    ? before || versus ? '还没通电' : '还没通电。这是你要给的脉冲'
    : lamp.unknown ? `开关${on ? '通' : '断'}`
    : duty === 0 ? '开关一直断：灯没有电'
    : on ? '开关通：电池送电' : '开关断：线圈接着送电'

  const shown = before ?? { duty, vin }
  const known = powered && !lamp.unknown
  // The lamp settles in many small steps. Drawing only those that can be seen keeps slow phones smooth.
  const line = before ? (before.vin * before.duty) / 100 : known ? Math.round(lamp.volts * 50) / 50 : undefined
  const lanes = useMemo(
    () => waves(shown.duty / 100, shown.vin, top, line, known || before ? lamp.rated : undefined, !compared ? 'none' : powered || before ? 'known' : 'asked'),
    [shown.duty, shown.vin, top, line, known, before, lamp.rated, compared, powered],
  )
  const notes: Record<string, ReactNode> = powered
    ? {
        node: lamp.unknown ? null : (
          <>
            通 {micros(duty)} → <b className="s-no">2</b> 灯 {lamp.volts.toFixed(1)} V
          </>
        ),
        old: `${oldWatts(vin).toFixed(0)} W`,
        new: `${newWatts(vin, duty / 100).toFixed(1)} W`,
      }
    : before ? {} : { node: `通 ${micros(duty)}`, old: '？', new: '？' }
  const charge = at * SLOWED * DOTS
  const tone = on ? 'on' : 'off'

  return (
    <div className={`g-stage s-stage${versus ? ' smps-versus' : ''}`}>
      <Bench state={state} tone={powered ? tone : undefined} playhead={powered ? head : undefined}>
        {versus ? <LinearCircuit powered={powered} vin={vin} charge={charge} celsius={versus.oldCelsius} watts={oldWatts(vin)} /> : null}
        <SwitchingCircuit on={powered ? on : undefined} vin={vin} lamp={lamp} charge={charge} trend={trend} celsius={versus?.newCelsius} />
      </Bench>
      <Scope
        span={SPAN}
        lanes={lanes.map((l) => ({ ...l, note: notes[l.id] }))}
        columns={stretches(shown.duty / 100).filter((s) => s.on)}
        playhead={powered ? head : undefined}
        flag={{ text: on ? '通' : '断', tone }}
        dot={{ lane: 'node', value: on ? vin : 0 }}
        lit={now}
        summary={`${state}，电池 ${vin.toFixed(0)} 伏${known ? `，灯上 ${lamp.volts.toFixed(1)} 伏` : ''}`}
        foot={powered ? '慢放 40 万倍 · 按住波形，停在那一刻' : before ? `这是上次 ${before.vin} V 的波形，新的要通电才看得到` : compared ? '哪边更热？通电才知道' : '灯上有几伏？通电才知道'}
        faded={before !== undefined}
      />
    </div>
  )
}

function waves(duty: number, vin: number, top: number, lamp: number | undefined, rated: number | undefined, heat: 'none' | 'asked' | 'known'): Lane[] {
  const parts = stretches(duty)
  const blocks = parts.filter((p) => p.on)
  const gaps = parts.filter((p) => !p.on)
  const lanes: Lane[] = [
    {
      id: 'node',
      no: 1,
      title: '开关后面的电压',
      share: heat === 'none' ? 1 : 2.4,
      y: [-0.6, top],
      traces: [
        { tone: 'off', lines: gaps.map((p) => [[p.from, 0], [p.to, 0]]) },
        { tone: 'on', lines: blocks.map((p) => [[p.from, 0], [p.from, vin], [p.to, vin], [p.to, 0]]), fill: lamp === undefined ? 0 : undefined },
      ],
      draw: (px, py) => {
        const [left, right] = [px(0), px(SPAN)]
        return (
          <>
            {lamp === undefined ? null : (
              // What is too much while the switch is on is as large as what is missing while it is off.
              parts.map((p) => {
                const box = { x: px(p.from), width: px(p.to) - px(p.from) }
                const level = py(p.on ? Math.min(lamp, vin) : lamp)
                return (
                  <g key={p.from}>
                    <rect className={p.on ? 'smps-direct' : 'smps-moved'} {...box} y={level} height={Math.max(0, py(0) - level)} />
                    {p.on ? <rect className="smps-moved" {...box} y={py(vin)} height={Math.max(0, level - py(vin))} /> : null}
                    {p.on ? <path className="smps-pulse" d={`M${box.x} ${py(0)}V${py(vin)}h${box.width}V${py(0)}`} /> : null}
                  </g>
                )
              })
            )}
            {rated === undefined ? null : (
              <path className="smps-goal" d={`M${left} ${py(rated)}H${right}`} />
            )}
            {lamp === undefined ? null : (
              <>
                <path className="smps-line is-edge" d={`M${left} ${py(lamp)}H${right}`} />
                <path className="smps-line" d={`M${left} ${py(lamp)}H${right}`} />
              </>
            )}
            <text className="s-text" x={left + 2} y={py(vin) - 6}>电池 {vin.toFixed(vin % 1 ? 1 : 0)} V</text>
            {rated === undefined ? null : (
              <text className="s-text is-limit smps-need" x={right - 2} y={py(rated) + (lamp !== undefined && lamp < rated ? -7 : 16)} textAnchor="end">本例的灯要 {rated} V</text>
            )}
          </>
        )
      },
    },
  ]
  if (heat === 'none') return lanes
  const peak = vin * lampAmps(lamp ?? 0)
  // One scale for both, so a block and a spike can be compared.
  const y: [number, number] = [0, 19]
  lanes.push(
    {
      id: 'old',
      no: 3,
      title: heat === 'asked' ? '老式电源的发热' : '老式：一直在发热',
      share: 1,
      y,
      traces: heat === 'asked' ? [] : [{ tone: 'heat', lines: [[[0, oldWatts(vin)], [SPAN, oldWatts(vin)]]], fill: 0 }],
    },
    {
      id: 'new',
      no: 4,
      title: heat === 'asked' ? '开关的发热' : '开关：切换时才热一下',
      share: 1,
      y,
      traces: heat === 'asked' ? [] : [{ tone: 'heat', lines: [[[0, 0], [SPAN, 0]], ...edges(duty).map((t): [number, number][] => [[t, 0], [t, peak], [t + SPIKE, 0]])], fill: 0 }],
    },
  )
  return lanes
}
