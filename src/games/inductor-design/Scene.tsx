import { useMemo } from 'react'
import { Scope, type Lane } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { Bench } from '../pfc/Bench'
import { BUS } from '../pfc/physics'
import { CutOpen } from './art'
import { Half } from './Half'
import {
  currentsOf, HOT, lookAt, momentAt, packed, partOf, PERIOD, rippleOf, SAFE_FILL, SPAN, tooHot, ZOOM, type Choice, type Job,
} from './level'
import type { Look, Part } from './physics'

/** Seconds of play per switching cycle, and dots that pass in it. */
const SLOW = 2.5
const DOTS = 6
/** Top of both current axes, A. A higher spike stretches them, up to a point. */
const ROOF = 27
const SPIKY = 60

export type Ghost = { job: Job; choice: Choice; celsius: number; name: string }

type Props = {
  job: Job
  choice: Choice
  /** Temperature of the coil. */
  celsius: number
  live: boolean
  /** Shows the limits. */
  limits?: boolean
  /** Nothing has been switched on yet. This is how it will settle. */
  preview?: boolean
  /** Without power the waveforms stay on this one, and nobody knows yet how the new coil does. */
  before?: Ghost
  /** Dashed, for comparison. */
  ghost?: Ghost
  /** Warming up: the line above the circuit says so. */
  warming?: boolean
  burnt?: boolean
}

const seen = ({ job, choice, celsius }: Ghost) => lookAt(job, choice, celsius)

/** The circuit, its coil cut open, and the current of that coil. */
export function Scene({ job, choice, celsius, live, limits, preview, before, ghost, warming, burnt = false }: Props) {
  const { fits, layers, room } = packed(job, choice)
  const powered = !before && !burnt && fits
  const head = usePlayhead(live && powered, SPAN, SLOW * ZOOM, 0.4e-6)

  const own = useMemo(() => lookAt(job, choice, celsius), [job, choice, celsius])
  const old = useMemo(() => (before ? seen(before) : undefined), [before])
  const beside = useMemo(() => (ghost ? seen(ghost) : undefined), [ghost])
  const shown = old ?? own
  const source = before ?? { job, choice, celsius }
  const part = useMemo(() => partOf(source.job, source.choice), [source.job, source.choice])
  const now = momentAt(part, shown.worst, source.celsius, head.at)
  const limit = limits ? source.job.limit : undefined
  const over = limits && own.peak > job.limit
  const roof = Math.min(SPIKY, Math.max(ROOF, 1.08 * shown.peak, limit ? 1.12 * limit : 0))

  const full = now.flux * shown.fill > shown.flux
  const doing = full && now.phase === 'on' ? '开关通：磁芯满了，电流猛冲'
    : full ? '开关断：磁芯还满着，电流掉得很快'
    : now.phase === 'on' ? '开关通：线圈存能，电流往上爬'
    : now.phase === 'off' ? '开关断：线圈放能，电流往下滑'
    : '开关断：线圈放空了，等下一次'
  const state = burnt ? '电流太大，开关烧了'
    : before ? '还没通电'
    : !fits ? '绕不下，没法通电'
    : preview ? `预演｜${doing}`
    : warming ? `通电｜${doing}`
    : doing
  const known = !before && fits
  const hot = tooHot(celsius)
  const tone = now.phase === 'on' ? 'on' : 'off'

  return (
    <div className="g-stage choke-stage">
      <Bench
        state={state}
        head={powered ? head : undefined}
        colours="蓝、绿只表示开关通和断"
        now={powered ? { amps: currentsOf(now, job.watts), charge: (head.at / PERIOD) * DOTS, tone } : undefined}
        gate={powered && now.phase === 'on' ? 'closed' : 'open'}
        mood={burnt ? 'dead' : before || !fits ? 'sleepy' : over || (limits && (hot || own.fill > SAFE_FILL)) ? 'worried' : 'happy'}
        read={{
          mains: `${job.vac}\u00a0V`,
          coil: powered ? `${now.amps.toFixed(0)} A${now.phase === 'on' ? ' ↗' : now.phase === 'off' ? ' ↘' : ''}` : undefined,
          bus: `约 ${BUS}\u00a0V`,
          load: `${job.watts / 1000}\u00a0kW`,
        }}
        loadName="后级"
        mark="coil"
        bang={burnt ? 'switch' : undefined}
      />
      <div className="g-panel choke-cut">
        <p className="choke-head">
          <b className="s-no">2</b>
          线圈切开看
          {limits ? <small>右边是本例的上限</small> : null}
        </p>
        <CutOpen core={job.core} {...choice} fill={known && !burnt ? own.fill : 0} celsius={known ? celsius : undefined} />
        <dl className="choke-facts">
          <Fact name="温度" value={!known ? '?' : `${celsius > 199 ? '>200' : celsius.toFixed(0)} °C`} most={limits ? `${HOT} °C` : undefined} bad={known && hot} />
          <Fact name="磁芯多满" value={!known ? '?' : `${Math.round(own.fill * 100)}%`} most={limits ? `${SAFE_FILL * 100}%` : undefined} bad={known && own.fill > SAFE_FILL} />
          <Fact name="线绕了" value={`${layers} 层`} most={`${room} 层`} bad={!fits} />
          <div className="choke-heat">
            <dt>发热</dt>
            <dd>{known ? `铜 ${watts(own.copper)} · 铁 ${watts(own.iron)} W` : '?'}</dd>
          </div>
        </dl>
      </div>
      <div className="choke-waves">
        <Half look={shown} roof={roof} limit={limit} ghost={beside} title={before ? '上次，半个市电周期' : '线圈电流，半个市电周期'} faded={!powered && !burnt} />
        <Zoom look={shown} part={part} celsius={source.celsius} roof={roof} limit={limit} ghost={ghost} beside={beside} head={powered ? head : undefined} now={now} state={state} faded={!powered && !burnt}
          foot={burnt ? '冲过上限，管子就坏了' : [`点线：平均 ${shown.worst.mean.toFixed(1)} A`, ghost && `虚线：${ghost.name}`, before ? '新的要通电才看得到' : `${preview ? '跑热以后 · ' : ''}慢放 25 万倍`, !before && !ghost && !preview && '按住能停'].filter(Boolean).join(' · ')} />
      </div>
    </div>
  )
}

const watts = (w: number) => (w > 99 ? '>99' : w.toFixed(1))

const Fact = ({ name, value, most, bad }: { name: string; value: string; most?: string; bad: boolean }) => (
  <div>
    <dt>{name}</dt>
    <dd>
      <em className={bad ? 'is-bad' : undefined}>{value}</em>
      {most ? <small>≤ {most}</small> : null}
    </dd>
  </div>
)

const STEPS = 40
/** The rising and the falling lines of three cycles. */
function linesOf(look: Look, part: Part, celsius: number) {
  const { on, fall } = look.worst
  const line = (from: number, to: number) => Array.from({ length: STEPS + 1 }, (_, i): [number, number] => {
    // Just inside, so that the ends belong to this stretch and not to the next.
    const t = from + (to - from) * Math.max(1e-6, Math.min(1 - 1e-6, i / STEPS))
    return [t, momentAt(part, look.worst, celsius, t).amps]
  })
  const starts = Array.from({ length: ZOOM }, (_, n) => n * PERIOD)
  return {
    up: starts.map((s) => line(s, s + on * PERIOD)),
    down: starts.map((s): [number, number][] => [...line(s + on * PERIOD, s + (on + fall) * PERIOD), ...(on + fall < 0.999 ? [[s + PERIOD, 0] as [number, number]] : [])]),
  }
}

type ZoomProps = {
  look: Look; part: Part; celsius: number; roof: number; limit?: number; ghost?: Ghost; beside?: Look
  head?: ReturnType<typeof usePlayhead>; now: ReturnType<typeof momentAt>; state: string; foot: string; faded: boolean
}

/** Three switching cycles from the highest moment of the band above. */
function Zoom({ look, part, celsius, roof, limit, ghost, beside, head, now, state, foot, faded }: ZoomProps) {
  const { lanes, columns } = useMemo(() => {
    const { up, down } = linesOf(look, part, celsius)
    const past = ghost && beside ? linesOf(beside, partOf(ghost.job, ghost.choice), ghost.celsius) : undefined
    const ripple = rippleOf(look)
    const { mean, on } = look.worst
    const lane: Lane = {
      id: 'coil',
      no: 2,
      title: '放大最高处',
      note: <>起伏 {ripple > 99 ? '>99' : ripple.toFixed(1)} A</>,
      share: 1,
      y: [0, roof],
      bands: limit ? [{ from: 0, to: limit }] : undefined,
      traces: [
        ...(past ? [{ tone: 'guide' as const, dashed: true, lines: [...past.up, ...past.down] }] : []),
        { tone: 'off', lines: down },
        { tone: 'on', lines: up },
      ],
      draw: (px, py) => <path className="choke-mean" d={`M${px(0)} ${py(mean)}H${px(SPAN)}`} />,
    }
    return { lanes: [lane], columns: Array.from({ length: ZOOM }, (_, n) => ({ from: n * PERIOD, to: (n + on) * PERIOD })) }
  }, [look, part, celsius, roof, limit, ghost, beside])
  return (
    <Scope
      span={SPAN}
      lanes={lanes}
      columns={columns}
      summary={head ? `${state}，线圈 ${now.amps.toFixed(1)} 安。最高 ${look.peak.toFixed(1)} 安` : `最高 ${look.peak.toFixed(1)} 安，起伏 ${rippleOf(look).toFixed(1)} 安`}
      playhead={head}
      flag={{ text: now.phase === 'on' ? '通' : now.phase === 'off' ? '断' : '空', tone: now.phase === 'on' ? 'on' : 'off' }}
      dot={{ lane: 'coil', value: now.amps }}
      foot={foot}
      faded={faded}
    />
  )
}
