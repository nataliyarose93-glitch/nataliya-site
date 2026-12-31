import { useMemo } from 'react'
import { Bench } from '../kit/Bench'
import { Scope, type Lane } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { Circuit } from './Circuit'
import { Curve } from './Curve'
import { CARGO_NAMES, SAFE_FILL, showAmps, SPAN, STRETCHES, view, type Job, type Rig, type View } from './level'

/** One sweep of the screen. */
const SWEEP = 7.5
const SLOWED = SWEEP / SPAN
/** Dots per second. A whole number per sweep, so that nothing jumps at its end. */
const DOTS = 18 / SWEEP

export type Ghost = Rig & { name: string }

type Props = {
  job: Job
  turns: number
  /** mm */
  gap: number
  live: boolean
  /** Shows the limits. */
  limits?: boolean
  ghost?: Ghost
  /** Without power the screen keeps the waveform of this rig. */
  before?: Rig
  burnt?: boolean
  /** 0 on the ground, 1 at the top. */
  lift: number
  /** Nothing has been lifted yet. This is what lifting it will do. */
  preview?: boolean
}

/** The circuit, the curve of its core and the current, all at the same moment. */
export function Scene({ job, turns, gap, live, limits, ghost, before, burnt = false, lift, preview }: Props) {
  const { cargo, amps, limit } = job
  const powered = !before && !burnt
  const head = usePlayhead(live && powered, SPAN, SWEEP, 0.4e-6)
  const { at } = head
  const now = STRETCHES.findLast((s) => s.from <= at)!
  const { on } = now

  const rig = useMemo<Rig>(() => before ?? { turns, gap, amps }, [before, turns, gap, amps])
  const seen = useMemo(() => view(rig), [rig])
  const moment = seen.at(at)
  const spike = seen.peak > limit
  const title = before ? `上次：${CARGO_NAMES.piano}` : `吊${CARGO_NAMES[cargo]}的电流`
  const lanes = useMemo(
    () => [{ ...wave(seen, limit, limits, ghost), title, note: <em className={limits && spike ? 'is-bad' : undefined}>最高 {showAmps(seen.peak, limit)}</em> }],
    [seen, limit, limits, ghost, title, spike],
  )

  const doing = moment.fill > 1 ? (on ? '磁芯满了：线圈拦不住，电流猛冲' : '磁芯还满着：电流掉得很快')
    : on ? '上管通：电池送电，电流往上爬'
    : '上管断：电流绕小圈，往下滑'
  const state = burnt ? '电流太大，上管烧了' : before ? '还没通电' : preview ? `预演｜${doing}` : doing
  const text = `线圈电流最高 ${showAmps(seen.peak, limit)}，磁芯最满 ${Math.round(seen.fill * 100)}%`

  return (
    <div className="g-stage s-stage winch-stage">
      <Bench state={state} tone={!powered ? undefined : on ? 'on' : 'off'} playhead={powered ? head : undefined}>
        <Circuit
          on={powered ? on : undefined}
          turns={turns}
          gap={gap}
          amps={moment.amps}
          fill={moment.fill}
          motor={amps}
          limit={limit}
          most={before ? undefined : seen.fill}
          charge={at * SLOWED * DOTS}
          cargo={cargo}
          lift={lift}
          mood={burnt || before ? 'sleepy' : spike || seen.fill > SAFE_FILL ? 'worried' : 'happy'}
          burnt={burnt}
        />
      </Bench>
      <div className="winch-graphs">
        <Curve
          rig={rig}
          view={seen}
          lane={lanes[0]}
          now={powered ? { ...moment, on } : undefined}
          ghost={ghost}
          limit={limits ? limit : undefined}
          title={before ? '上次的磁芯' : '磁芯多满'}
          faded={before !== undefined}
        />
        <Scope
          span={SPAN}
          lanes={lanes}
          columns={ON}
          playhead={powered ? head : undefined}
          flag={{ text: on ? '通' : '断', tone: on ? 'on' : 'off' }}
          dot={{ lane: 'current', value: moment.amps, toLeft: true }}
          lit={now}
          summary={powered ? `${state}，${showAmps(moment.amps, limit)}。${text}` : text}
          foot={burnt ? '冲过上限，管子就坏了' : before ? '新的要起吊才看得到' : preview ? '预演，还没吊 · 慢放 25 万倍' : '慢放 25 万倍 · 按住能停'}
          faded={before !== undefined}
        />
      </div>
    </div>
  )
}

const ON = STRETCHES.filter((s) => s.on)
const STEPS = 60
const lineOf = (seen: View, { from, to }: { from: number; to: number }) =>
  Array.from({ length: STEPS + 1 }, (_, i): [number, number] => {
    // Just inside the stretch, so that its ends belong to it and not to its neighbour.
    const t = from + (to - from) * Math.max(1e-6, Math.min(1 - 1e-6, i / STEPS))
    return [t, seen.at(t).amps]
  })

function wave(seen: View, limit: number, limits?: boolean, ghost?: Ghost): Lane {
  const y: [number, number] = [-0.4 * limit, 1.7 * limit]
  const old = ghost && view(ghost)
  const lines = (v: View, on: boolean) => STRETCHES.filter((s) => s.on === on).map((s) => lineOf(v, s))
  return {
    id: 'current',
    no: 2,
    title: '',
    share: 1,
    y,
    bands: limits ? [{ from: y[0], to: limit }] : undefined,
    traces: [
      ...(old ? [{ tone: 'guide' as const, dashed: true, lines: [...lines(old, true), ...lines(old, false)] }] : []),
      { tone: 'off', lines: lines(seen, false) },
      { tone: 'on', lines: lines(seen, true) },
    ],
    draw: (px, py) => (
      <>
        <path className="winch-axis" d={`M0 ${py(0)}H${px(SPAN) + 12}`} />
        <text className="s-text" x={px(0) + 2} y={py(0) + 14}>0 A</text>
        {ghost ? <text className="s-text" x={px(SPAN) - 2} y={py(y[0]) - 5} textAnchor="end">虚线：{ghost.name}</text> : null}
        {limits ? <text className="s-text is-limit" x={px(SPAN) - 2} y={py(limit) - 6} textAnchor="end">本例的管子最多 {limit} A</text> : null}
      </>
    ),
  }
}
