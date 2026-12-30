import { useMemo, type ReactNode } from 'react'
import { Bench, Pause } from '../kit/drawing'
import { Scope, type Lane } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { Circuit } from './Circuit'
import { ampsAt, BAND, settled, stretches, troubleOf, type Beat } from './physics'

const SWEEP = 8
/** Dots per second. A whole number per sweep, so that nothing jumps at its end. */
const DOTS = 48 / SWEEP

export const micros = (t: number) => (t * 1e6).toFixed(0)
export const showAmps = (a: number) => `${a.toFixed(2)} A`
export const swingOf = (henries: number, beat: Beat) => {
  const { low, high } = settled(henries, beat)
  return high - low
}

export type Setup = { henries: number; beat: Beat }
type Props = Setup & {
  live: boolean
  /** Dashed behind the waveform, or all there is while the power is off. */
  ghost?: Setup & { name: string }
  powered?: boolean
}

/** Two deadlines wide, so that the climb and the steady part both show. */
export const spanOf = (beat: Beat) => 2 * beat.by

/** The circuit the player completed, with a machine at the switch. */
export function Scene({ henries, beat, live, ghost, powered = true }: Props) {
  const span = Math.max(spanOf(beat), ghost ? spanOf(ghost.beat) : 0)
  const head = usePlayhead(live && powered, span, SWEEP, span * 0.02)
  const all = useMemo(() => stretches(henries, beat, span), [henries, beat, span])
  const amps = ampsAt(head.at, henries, all)
  const now = all.findLast((s) => s.from <= head.at) ?? all[0]
  const trouble = troubleOf(henries, beat)
  const state = !powered ? '还没通电' : now.on ? '接通：电池送电，电流往上爬' : '断开：电流绕着圈，慢慢降'
  const { lanes, columns } = useMemo(() => waves({ henries, beat }, span, ghost, powered), [henries, beat, span, ghost, powered])
  const note: ReactNode = powered ? (
    <>
      每次接通 {micros(beat.on)} µs → <em className={trouble === 'wavy' ? 'is-bad' : undefined}>爬高 {showAmps(swingOf(henries, beat))}</em>
    </>
  ) : undefined
  return (
    <div className="g-stage d-stage">
      <Bench state={state} tone={powered ? (now.on ? 'on' : 'off') : undefined} action={powered ? <Pause paused={head.paused} onClick={head.toggle} /> : undefined}>
        <Circuit
          closed={powered && now.on} loop={!powered ? undefined : now.on ? 'closed' : amps > 0.02 ? 'round' : undefined}
          amps={powered ? amps : 0} moved={(head.at / span) * SWEEP * DOTS} henries={henries} valve={{ place: 'coil', up: true }}
          mood={!powered ? 'sleepy' : trouble ? 'worried' : 'happy'}
          label={powered ? `${state}，${amps.toFixed(1)} 安` : '还没通电的电路：电池、开关、线圈、小灯和单向阀'}
        />
      </Bench>
      <Scope
        span={span} columns={columns} playhead={powered ? head : undefined}
        lanes={lanes.map((l) => (l.id === 'current' ? { ...l, note } : l))}
        flag={{ text: now.on ? '通' : '断', tone: now.on ? 'on' : 'off' }}
        dot={{ lane: 'current', value: amps, since: { at: now.from, value: now.start } }} lit={now}
        summary={powered ? `${state}，${amps.toFixed(1)} 安` : `${ghost?.name}的波形`}
        foot={powered ? `慢放约 ${(SWEEP / span / 1e4).toFixed(1)} 万倍 · 按住波形，停在那一刻` : `这是${ghost?.name}的波形，新的要通电才看得到`}
        faded={!powered}
      />
    </div>
  )
}

function waves(now: Setup, span: number, ghost: (Setup & { name: string }) | undefined, powered: boolean): { lanes: Lane[]; columns: { from: number; to: number }[] } {
  const shown = powered || !ghost ? now : ghost
  const behind = powered && ghost && (ghost.henries !== now.henries || ghost.beat !== now.beat) ? ghost : undefined
  const parts = stretches(shown.henries, shown.beat, span)
  const curves = (s: Setup, on: boolean) => {
    const all = stretches(s.henries, s.beat, span)
    return all.filter((p) => p.on === on).map((p) =>
      Array.from({ length: 9 }, (_, i): [number, number] => {
        const t = p.from + ((p.to - p.from) * i) / 8
        // The end of a stretch still belongs to it.
        return [t, ampsAt(Math.min(t, p.to - (p.to - p.from) * 1e-6), s.henries, all)]
      }))
  }
  const { by } = powered ? now.beat : shown.beat
  return {
    columns: parts.filter((p) => p.on),
    lanes: [
      {
        id: 'switch', no: 1, title: '开关：机器在按', share: 0.7, y: [0, 1],
        traces: [
          { tone: 'off', lines: parts.filter((p) => !p.on).map((p) => [[p.from, 0], [p.to, 0]]) },
          { tone: 'on', lines: parts.filter((p) => p.on).map((p) => [[p.from, 0], [p.from, 1], [p.to, 1], [p.to, 0]]), fill: 0 },
        ],
      },
      {
        id: 'current', no: 2, title: '线圈里的电流', share: 2.6, y: [-0.1, 2.9],
        traces: [
          ...(behind ? [{ tone: 'guide' as const, lines: [...curves(behind, true), ...curves(behind, false)], dashed: true }] : []),
          { tone: 'off', lines: curves(shown, false) },
          { tone: 'on', lines: curves(shown, true) },
        ],
        draw: (px, py) => (
          <>
            <rect className="coil-path" x={px(by)} width={px(span) - px(by)} y={py(BAND[1])} height={py(BAND[0]) - py(BAND[1])} />
            <path className="coil-deadline" d={`M${px(by)} ${py(2.5)}V${py(0)}`} />
            <text className="s-text is-limit" x={px(by) + 5} y={py(2.35)}>本例：{micros(by)} µs 起，留在绿带里</text>
            {behind ? <text className="s-text" x={px(span) - 2} y={py(0.08)} textAnchor="end">虚线：{behind.name}</text> : null}
          </>
        ),
      },
    ],
  }
}
