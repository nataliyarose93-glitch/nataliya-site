import { useMemo } from 'react'
import { Bench, Pause } from '../kit/drawing'
import { Scope, type Lane } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { Circuit } from './Circuit'
import { capacitorAmps, REBOOT, ROOM, settled, stretchAt, stretches, SUPPLY, voltsAt, type Site } from './physics'

/** Real seconds on screen, and how long the playhead takes for them. */
const SPAN = 0.4
const SWEEP = 8
/** Dots per second. A whole number per sweep, so that nothing jumps at its end. */
const DOTS = 40 / SWEEP

export const millis = (t: number) => (t * 1e3).toFixed(0)
/** Never rounded over a limit: 2.96 V is not 3.0 V, and 3.29 V is not 3.3 V. */
export const showVolts = (v: number) => `${(Math.floor(v * 10 + 1e-9) / 10).toFixed(1)} V`

export type Setup = { farads: number; site: Site }
type Props = Setup & {
  live: boolean
  /** Dashed behind the waveforms, or all there is while the power is off. */
  ghost?: Setup & { name: string }
  /** Draws what the task asks for. */
  limits?: boolean
  powered?: boolean
}

export function Scene({ farads, site, live, ghost, limits, powered = true }: Props) {
  const head = usePlayhead(live && powered, SPAN, SWEEP, SPAN * 0.02)
  const all = useMemo(() => stretches(farads, site, SPAN), [farads, site])
  const now = stretchAt(head.at, all)
  const volts = voltsAt(head.at, farads, site, all)
  const into = capacitorAmps(volts, site.amps, now.on)
  const { low } = settled(farads, site)
  const down = volts < REBOOT
  const state = !powered ? '还没通电'
    : down ? (now.on ? '来电了，小电脑正在重启' : `低于 ${REBOOT} V，小电脑关机了`)
    : now.on ? '有电：电源带着小电脑，也给电容充电' : '断电：电容顶着，给小电脑送电'
  const { lanes, columns } = useMemo(() => waves({ farads, site }, ghost, !!limits, powered), [farads, site, ghost, limits, powered])
  const trouble = low < REBOOT || (limits && low < ROOM)
  const note = powered ? (
    <>
      断电 {millis(site.off)} ms → <em className={trouble ? 'is-bad' : undefined}>最低 {showVolts(low)}</em>
    </>
  ) : undefined
  return (
    <div className="g-stage d-stage cap-stage">
      <Bench state={state} tone={!powered || down ? undefined : now.on ? 'on' : 'off'} action={powered ? <Pause paused={head.paused} onClick={head.toggle} /> : undefined}>
        <Circuit
          on={powered && now.on} idle={!powered} volts={volts} capacitorAmps={into} amps={site.amps}
          moved={(head.at / SPAN) * SWEEP * DOTS} farads={farads} box={limits ? site.box : undefined}
          mood={!powered ? 'sleepy' : down ? 'dead' : volts < ROOM ? 'worried' : 'happy'}
          label={powered ? `${state}，${volts.toFixed(1)} 伏` : '还没通电的电路：电源、开关、电阻，电容和小电脑并排'}
        />
      </Bench>
      <Scope
        span={SPAN} columns={columns} playhead={powered ? head : undefined}
        lanes={lanes.map((l) => (l.id === 'volts' ? { ...l, note } : l))}
        flag={{ text: now.on ? '有' : '断', tone: now.on ? 'on' : 'off' }}
        dot={{ lane: 'volts', value: volts, since: now.on ? undefined : { at: now.from, value: now.start } }} lit={now}
        summary={powered ? `${state}，${volts.toFixed(1)} 伏` : `${ghost?.name}的波形`}
        foot={powered ? `慢放约 ${SWEEP / SPAN} 倍 · 按住波形，停在那一刻` : `这是${ghost?.name}的波形，新的要通电才看得到`}
        faded={!powered}
      />
    </div>
  )
}

function waves(now: Setup, ghost: (Setup & { name: string }) | undefined, limits: boolean, powered: boolean): { lanes: Lane[]; columns: { from: number; to: number }[] } {
  const shown = powered || !ghost ? now : ghost
  const behind = powered && ghost && (ghost.farads !== now.farads || ghost.site !== now.site) ? ghost : undefined
  const parts = stretches(shown.farads, shown.site, SPAN)
  /** One line per stretch, in volts or in amps through the capacitor. */
  const curves = (s: Setup, on: boolean, what: 'volts' | 'amps') => {
    const all = stretches(s.farads, s.site, SPAN)
    return all.filter((p) => p.on === on).map((p) =>
      Array.from({ length: 25 }, (_, i): [number, number] => {
        // Closer together at the start, where a small capacitor charges fast. The end still belongs to the stretch.
        const t = p.from + (p.to - p.from) * (i / 24) ** 2 * (1 - 1e-6)
        const v = voltsAt(t, s.farads, s.site, all)
        return [t, what === 'volts' ? v : capacitorAmps(v, s.site.amps, on)]
      }))
  }
  const dashed = (what: 'volts' | 'amps') =>
    behind ? [{ tone: 'guide' as const, lines: [...curves(behind, true, what), ...curves(behind, false, what)], dashed: true }] : []
  const goal = limits ? ROOM : undefined
  return {
    columns: parts.filter((p) => p.on),
    lanes: [
      {
        id: 'supply', no: 1, title: '电源：有电，还是断电', share: 0.6, y: [0, 1],
        traces: [
          { tone: 'off', lines: parts.filter((p) => !p.on).map((p) => [[p.from, 0], [p.to, 0]]) },
          { tone: 'on', lines: parts.filter((p) => p.on).map((p) => [[p.from, 0], [p.from, 1], [p.to, 1], [p.to, 0]]), fill: 0 },
        ],
      },
      {
        id: 'amps', no: 2, title: '电容的电流', note: '线上面充电，线下面送电', share: 1.7, y: [-0.13, 0.4],
        traces: [
          ...dashed('amps'),
          { tone: 'off', lines: curves(shown, false, 'amps'), fill: 0 },
          { tone: 'on', lines: curves(shown, true, 'amps'), fill: 0 },
        ],
        draw: (px, py) => <path className="cap-zero" d={`M${px(0)} ${py(0)}H${px(SPAN)}`} />,
      },
      {
        id: 'volts', no: 3, title: '小电脑得到的电压', share: 2, y: [0, SUPPLY],
        traces: [...dashed('volts'), { tone: 'off', lines: curves(shown, false, 'volts') }, { tone: 'on', lines: curves(shown, true, 'volts') }],
        draw: (px, py) => (
          <>
            <rect className="cap-reboot" x={px(0)} width={px(SPAN) - px(0)} y={py(REBOOT)} height={py(0) - py(REBOOT)} />
            <text className="s-text is-amber" x={px(0) + 5} y={py(REBOOT) + 16}>本例：低于 {REBOOT} V 就重启</text>
            {goal ? (
              <>
                <path className="cap-room" d={`M${px(0)} ${py(goal)}H${px(SPAN)}`} />
                <text className="s-text is-limit" x={px(SPAN) - 3} y={py(goal) + 14} textAnchor="end">本例：留到 {goal} V</text>
              </>
            ) : null}
            {behind ? <text className="s-text" x={px(SPAN) - 3} y={py(0) - 5} textAnchor="end">虚线：{behind.name}</text> : null}
          </>
        ),
      },
    ],
  }
}
