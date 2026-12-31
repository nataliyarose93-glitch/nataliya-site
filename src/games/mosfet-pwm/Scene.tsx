import { useMemo, type ReactNode } from 'react'
import { Bench } from '../kit/Bench'
import { ease, useSim } from '../kit/hooks'
import { Scope, type Lane } from '../kit/Scope'
import { digits } from '../kit/problem'
import { usePlayhead } from '../kit/usePlayhead'
import { Circuit } from './Circuit'
import {
  AMPS, celsius, coilAmpsAt, edges, FIRST, HEAT_WIDTH, HOT, isOn, onTime, RIPPLE, ripple, SPAN, stretches, troubleOf, type Site,
} from './physics'

/** One sweep of the screen. */
const SWEEP = 8
const SLOWED = SWEEP / SPAN
/** Seconds of play that the heat of one change-over takes to reach the chip. */
const FALL = 0.45
/** Dots per second. A whole number per sweep, so that nothing jumps at its end. */
const DOTS = 18 / SWEEP

const micros = (t: number) => (t * 1e6).toFixed(t < 1e-6 ? 2 : 1)
export const showAmps = (a: number) => `${a.toFixed(2)} A`

const climb = (f: number, henries: number) => {
  const all = stretches(f).map(({ from, to, on }) => {
    // Just inside the stretch, so that the ends belong to it and not to its neighbour.
    const tiny = (to - from) * 1e-6
    return { on, line: [from + tiny, to - tiny].map((t): [number, number] => [t, coilAmpsAt(t, f, henries)]) }
  })
  return { on: all.filter((s) => s.on).map((s) => s.line), off: all.filter((s) => !s.on).map((s) => s.line) }
}

export type Ghost = { f: number; henries: number; name: string }

type Props = {
  f: number
  site: Site
  live: boolean
  /** Shows the limits on the drawing and says when one is broken. */
  limits?: boolean
  /** Shows the limit for the chip alone. */
  hot?: boolean
  ghost?: Ghost
  /** Without power the screen keeps the waveforms of `ghost`. */
  powered?: boolean
  /** The rise the player worked out, drawn over what the current really does. */
  claim?: number
  /** Symbols of a formula, on the circuit and on the waveforms. */
  marks?: Marks
  /** Stay on this stretch, to talk about it. */
  loop?: { from: number; to: number }
}

type Px = (t: number) => number
type Py = (lane: string, v: number) => number
export type Marks = { circuit?: ReactNode; scope?: (px: Px, py: Py) => ReactNode }

/** The circuit and its waveforms at the same moment. */
export function Scene({ f, site, live, limits, hot = limits, ghost, powered = true, claim, marks, loop }: Props) {
  const head = usePlayhead(live && powered, SPAN, SWEEP, loop?.from ?? 0.3e-6, loop)
  const target = powered ? celsius(f, site) : site.room
  const { temp } = useSim(live, () => ({ temp: target }), (s, dt) => {
    s.temp = ease(s.temp, target, dt, 0.3)
  })

  const { at } = head
  const on = isOn(at, f)
  const amps = coilAmpsAt(at, f, site.henries)
  const now = stretches(f).findLast((s) => s.from <= at)!
  // The screen opens in the middle of a stretch. That is not a change-over.
  const age = now.from > 0 ? ((at - now.from) * SLOWED) / FALL : 1
  const rise = ripple(f, site.henries)
  const trouble = limits ? troubleOf(f, site) : undefined
  const tooMuch = trouble === 'ripple'
  const tooHot = hot && Math.round(celsius(f, site)) > HOT
  const state = !powered ? '还没通电' : on ? '上管通：电池送电，电流往上爬' : '上管断：电流绕小圈，往下滑'

  const shown = powered || !ghost ? { f, henries: site.henries } : ghost
  const behind = powered ? ghost : undefined
  const most = limits ? (site.ripple ?? RIPPLE) : undefined
  const { lanes, columns } = useMemo(
    () => waves(shown.f, shown.henries, most, behind),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- compared by value
    [shown.f, shown.henries, most, behind?.f, behind?.henries, behind?.name],
  )
  const notes: Record<string, ReactNode> = powered
    ? {
        switch: null,
        current: (
          <>
            每次接通 {micros(onTime(f))} µs → <em className={tooMuch ? 'is-bad' : undefined}>爬高 {showAmps(rise)}</em>
          </>
        ),
        heat: (
          <>
            这段时间 {edges(f).length} 次 → <em className={tooHot ? 'is-bad' : undefined}>{target.toFixed(0)} °C</em>
          </>
        ),
      }
    : {}

  return (
    <div className="g-stage s-stage">
      <Bench state={state} tone={!powered ? undefined : on ? 'on' : 'off'} playhead={powered ? head : undefined}>
        <Circuit
          on={powered ? on : undefined}
          amps={amps}
          charge={at * SLOWED * DOTS}
          drop={powered ? age : undefined}
          celsius={temp}
          limit={hot ? HOT : undefined}
          coil={(site.henries / FIRST.henries) ** 0.7}
          henries={site.henries}
          mood={!powered ? 'sleepy' : tooMuch || tooHot ? 'worried' : 'happy'}
          marks={marks?.circuit}
        />
      </Bench>
      <Scope
        span={SPAN}
        lanes={lanes.map((l) => ({ ...l, note: notes[l.id] }))}
        columns={columns}
        playhead={powered ? head : undefined}
        flag={{ text: on ? '通' : '断', tone: on ? 'on' : 'off' }}
        dot={{ lane: 'current', value: amps, since: { at: now.from, value: coilAmpsAt(now.from + 1e-12, f, site.henries) } }}
        lit={now}
        pulse={age < 1 ? { lane: 'heat', at: now.from, age } : undefined}
        summary={powered ? `${state}，${amps.toFixed(1)} 安` : `${ghost?.name}的波形`}
        foot={powered ? '慢放 40 万倍 · 按住波形，停在那一刻' : `这是${ghost?.name}的波形，新的要通电才看得到`}
        faded={!powered}
        overlay={(px, py) => (
          <>
            {claim && powered ? <Claim amps={claim} px={px} py={py} /> : null}
            {marks?.scope?.(px, py)}
          </>
        )}
      />
    </div>
  )
}

const PLAIN: [number, number] = [-0.25, 2.25]

/** Two lines the current should just touch, if the sum was right. */
function Claim({ amps, px, py }: { amps: number; px: Px; py: Py }) {
  const fits = amps / 2 < PLAIN[1] - AMPS
  const [top, low] = [1, -1].map((side) => py('current', AMPS + side * Math.min(amps / 2, PLAIN[1] - AMPS)))
  return (
    <>
      <path className="pwm-claim" d={`M${px(0)} ${top}H${px(SPAN)}M${px(0)} ${low}H${px(SPAN)}`} />
      <text className="s-text is-claim" x={px(0) + 4} y={fits && amps < 1.5 ? top - 5 : top + 14}>
        你算的 {digits(amps)} A{fits ? '' : '，画不下'}
      </text>
    </>
  )
}

function waves(f: number, henries: number, most?: number, ghost?: Ghost): { lanes: Lane[]; columns: { from: number; to: number }[] } {
  const parts = stretches(f)
  const now = climb(f, henries)
  const before = ghost && (ghost.f !== f || ghost.henries !== henries) ? climb(ghost.f, ghost.henries) : undefined
  const di = ripple(f, henries)
  const blocks = parts.filter((p) => p.on)
  const sparks = edges(f)
  const lanes: Lane[] = [
    {
      id: 'switch',
      no: 1,
      title: '上管：一会儿通，一会儿断',
      share: 1,
      y: [0, 1],
      traces: [
        { tone: 'off', lines: parts.filter((p) => !p.on).map((p) => [[p.from, 0], [p.to, 0]]) },
        { tone: 'on', lines: blocks.map((p) => [[p.from, 0], [p.from, 1], [p.to, 1], [p.to, 0]]), fill: 0 },
      ],
    },
    {
      id: 'current',
      no: 2,
      title: '线圈电流',
      share: 2.7,
      // Closer in once there is a limit to keep to. Only hopeless settings run off the lane.
      y: most ? [0.3, 1.7] : PLAIN,
      bands: most ? [{ from: AMPS - most / 2, to: AMPS + most / 2 }] : undefined,
      traces: [
        ...(before ? [{ tone: 'guide' as const, lines: [...before.on, ...before.off], dashed: true }] : []),
        { tone: 'off', lines: now.off },
        { tone: 'on', lines: now.on },
      ],
      draw: (px, py) => {
        const [top, low] = [py(AMPS + di / 2), py(AMPS - di / 2)]
        const x = px(SPAN) - 5
        return (
          <>
            <path className="pwm-span" d={`M${x - 5} ${top}h10M${x - 5} ${low}h10M${x} ${top}V${low}`} />
            {before && ghost ? (
              <text className="s-text" x={px(SPAN * 0.97)} y={py(most ? 0.33 : -0.2)} textAnchor="end">虚线：{ghost.name}</text>
            ) : null}
            {most ? <text className="s-text is-limit" x={px(0) + 2} y={py(AMPS + most / 2) - 5}>本例起伏最多 {most} A</text> : null}
          </>
        )
      },
    },
    {
      id: 'heat',
      no: 3,
      title: '每次切换，热一下',
      share: 1.1,
      y: [0, 1],
      traces: [
        { tone: 'heat', lines: sparks.map((t) => [[t, 0], [t, 1], [t + HEAT_WIDTH, 0]]), fill: 0 },
      ],
    },
  ]
  return { lanes, columns: blocks }
}
