import { useMemo } from 'react'
import type { Mood } from '../how-smps-works/art'
import { board } from '../full-bridge/board'
import { FullBridge, No } from '../full-bridge/FullBridge'
import { Tank } from '../full-bridge/Tank'
import { TANK_ROOM } from '../full-bridge/tank'
import { useSize } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Pause } from '../kit/Pause'
import { Scope, type Lane } from '../kit/Scope'
import { usePlayhead } from '../kit/usePlayhead'
import { saturation } from '../magnetics/physics'
import { Section } from './art'
import { hillNote, layout } from './layout'
import { LOAD_AMPS, momentAt, mostSent, peakFlux, RATIO, type Moment } from './physics'
import { faultOf, leakGoal, measure, TANK_SLACK, TANK_UH, turnsOf, type Check, type Design, type Fault, type Task } from './tasks'

export type Checking = { checks: Check[]; done: number; fault?: Fault; party: boolean }
type Props = {
  design: Design
  task: Task
  live: boolean
  /** `core` shows what turns and gap do, `winding` only the current that makes the hill. */
  waves: 'core' | 'winding'
  /** The player has sent the part in. */
  checking?: Checking
  /** Heat, field and leakage stay unknown, and nothing runs. */
  hidden?: boolean
  /** Its hill is drawn as a dashed line. */
  old?: Design
  /** Instead of the title of the section. */
  said?: string
  /** What the meters show. */
  show: { heat?: boolean; left?: boolean; leak?: boolean }
}

/** Seconds of play for one period of 10 µs. */
const SECONDS = 8
const FULL = saturation(100)
const OPTIONS = { bodies: true, outputCoil: false }
const { core: MIDDLE } = board(TANK_ROOM, OPTIONS)
const PUSHES = { a: '左上、右下通：从左往右推', b: '右上、左下通：从右往左推' }
/** Too little to draw. */
const NONE = 0.15

/** The bridge with this transformer in it, its waveforms, and the transformer cut open, all at one moment. */
export function Scene({ design, task, live, waves, checking, hidden, old, said, show }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const { gap } = design
  const { left } = task
  const turns = turnsOf(design)
  const L = layout(width, height, waves === 'winding')
  /** Then the winding rounds say it beside the title instead of in a line below. */
  const flat = width > 0 && L.low && waves === 'winding'
  const foot = waves === 'core' ? '一个周期 10 µs，慢放 80 万倍 · 按住能停' : hidden ? '排法不改波形，只改切开图里的山' : '涂色越高，山越高 · 排法不改波形'
  const lanes = useMemo(() => wavesOf(turns, gap, waves, left, flat ? foot : undefined), [turns, gap, waves, left, flat, foot])
  const head = usePlayhead(live && !hidden, 1, SECONDS, 0.06)
  const at = Math.min(head.at, 1 - 1e-6)
  const now = momentAt(turns, gap, at)
  const most = useMemo(() => mostSent(turns, gap), [turns, gap])
  const amps = now.stays + now.sent
  const m = useMemo(() => measure(design), [design])
  const past = useMemo(() => old && measure(old).coil, [old])

  const full = Math.abs(now.flux) > FULL
  const rising = now.flux > 0 === (now.push === 'a')
  const doing = full ? (rising ? '磁芯满了，电流猛冲' : '磁芯还满着，电流往回掉') : PUSHES[now.push]
  const state = hidden ? '还没送检，母线已带电' : `${checking ? '送检' : '预演'}｜${doing}`
  const fault = checking?.fault
  const wrong = Boolean(faultOf(design, task))
  const mood: Mood = hidden ? 'sleepy' : fault === 'slim' ? 'worried' : fault ? 'dead' : checking?.party ? 'happy' : wrong ? 'worried' : 'happy'
  const sent = Math.abs(now.sent) * RATIO
  const closed = { a: now.push === 'a' && !hidden, b: now.push === 'b' && !hidden }
  const goal = task.outside === undefined ? undefined : leakGoal(task.outside)
  const unknown = (text: string) => (hidden ? '?' : text)

  return (
    <div className={`g-stage fb-scene sand-stage is-${waves}`}>
      <div className="g-panel sand-bench">
        <p className={`sand-state is-${hidden ? 'none' : full ? 'full' : now.push}`}>
          <span>{state}</span>
          {hidden ? null : <Pause head={head} />}
        </p>
        <FullBridge
          switches={{ s1: closed.a ? 'on' : 'off', s4: closed.a ? 'on' : 'off', s2: closed.b ? 'on' : 'off', s3: closed.b ? 'on' : 'off' }}
          push={hidden ? 'idle' : now.push}
          primary={
            hidden || Math.abs(amps) < NONE ? undefined
            : closed.a ? { left: 'upper', right: 'lower', reverse: amps < 0 }
            : { left: 'lower', right: 'upper', reverse: amps > 0 }
          }
          secondary={hidden || sent < RATIO * NONE ? [] : [now.push === 'a' ? 'upper' : 'lower']}
          amps={hidden ? { primary: 0, load: 0, spare: 0 } : { primary: amps, load: LOAD_AMPS, spare: sent < RATIO * NONE ? -LOAD_AMPS : sent - LOAD_AMPS }}
          charge={at * SECONDS * 2}
          bus={400}
          turns={RATIO}
          volts={hidden ? undefined : 48}
          mood={mood === 'dead' ? 'worried' : mood}
          load="mast"
          room={TANK_ROOM}
          {...OPTIONS}
          label={`带谐振的全桥，母线 400 伏，变压器在中间。${state}`}
        >
          <Tank {...OPTIONS} live={!hidden && Math.abs(amps) >= NONE} />
          <rect className="sand-mark" x={MIDDLE - 34} y="33" width="68" height="160" rx="10" />
          <No x={248} y={77} n={1} />
          <No x={MIDDLE - 25} y={24} n={2} />
        </FullBridge>
        <p className="sand-safe">
          <strong>高压 · 碰到会致命</strong>
          <small>紫、粉只表示往哪边推，不是电线的颜色</small>
        </p>
      </div>

      <Scope
        span={1}
        lanes={lanes}
        columns={[]}
        playhead={hidden ? undefined : head}
        flag={{ text: now.push === 'a' ? '正推' : '反推', tone: now.push === 'a' ? 'on' : 'off' }}
        dot={waves === 'core' ? { lane: 'flux', value: now.flux } : { lane: 'current', value: amps }}
        lit={now.push === 'a' ? { from: 0, to: 0.5 } : { from: 0.5, to: 1 }}
        summary={`${state}，磁密 ${now.flux.toFixed(2)} 特斯拉，原边 ${amps.toFixed(0)} 安`}
        foot={flat ? undefined : foot}
        faded={hidden}
      />

      <div className={`g-panel sand-cut${now.push === 'b' ? ' is-b' : ''}`}>
        <p className="sand-title">
          <b className="s-no">2</b>
          {checking ? (checking.party ? '这几项都过了' : '检查中') : said ?? '变压器切开看'}
          {checking?.checks.map((c, i) => (
            <i key={c.name} className={i >= checking.done ? '' : c.fault ? 'is-bad' : 'is-ok'}>{`${c.name}${i >= checking.done ? '' : c.fault ? ' ✗' : ' ✓'}`}</i>
          ))}
          {flat && !checking && !said ? <small>{hillNote(hidden)}</small> : null}
        </p>
        <div className="sand-scene" ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-order={design.order.join('')} data-fault={fault ?? ''}
              aria-label={`绕组 ${turns} 比 ${turns} 层，厚 ${m.depth.toFixed(1)} 毫米，绝缘 ${design.paper.toFixed(1)} 毫米${hidden ? '' : `，山高 ${m.top} 层，发热 ${m.heat.toFixed(1)} 瓦`}`}>
              <Section L={L} coil={m.coil} core={m.core} paper={design.paper} gap={gap} mood={mood} hidden={hidden} old={past}
                flux={hidden ? 0 : now.flux / FULL} current={now.sent / most}
                spark={fault === 'thin'} smoke={fault === 'beside' ? 'gap' : fault === 'copper' ? 'copper' : fault === 'core' || fault === 'saturated' ? 'core' : undefined} />
            </svg>
          ) : null}
        </div>
        <div className={`sand-meters${show.leak ? ' has-leak' : ''}`}>
          {show.heat && task.heat !== undefined ? (
            <Meter label="发热" value={hidden ? 0 : m.heat} max={task.heat * 1.7} text={unknown(`${m.heat.toFixed(1)} W`)} goal={[0, task.heat]}
              goalText={hidden || show.leak ? `本例最多 ${task.heat} W` : `磁芯 ${m.core.toFixed(1)} + 铜 ${m.coil.copper.toFixed(1)}，本例最多 ${task.heat} W`} />
          ) : null}
          {show.left && task.left ? (
            <Meter label="断开时还剩" value={m.left} max={14} text={`${m.left.toFixed(1)} A`} goal={task.left} goalText={`本例要 ${task.left[0]} 到 ${task.left[1]} A`} />
          ) : null}
          {show.leak && goal ? (
            <Meter label="漏感" value={hidden ? 0 : m.leak} max={14} text={unknown(`${m.leak.toFixed(1)} µH`)} goal={goal}
              goalText={`外面 ${task.outside} + ${unknown(m.leak.toFixed(1))}，要 ${TANK_UH - TANK_SLACK} 到 ${TANK_UH + TANK_SLACK}`} />
          ) : null}
        </div>
      </div>
    </div>
  )
}

const STEPS = 60
type Dot = [number, number]
/** Above this the core is full, and the real current ends in a broken switch. */
const TALLEST = 40

function wavesOf(turns: number, gap: number, waves: Props['waves'], left?: [number, number], note?: string): Lane[] {
  const curve = (push: Moment['push'], y: (now: Moment) => number): Dot[] =>
    Array.from({ length: STEPS + 1 }, (_, i) => {
      const u = (push === 'a' ? 0 : 0.5) + (0.5 * Math.min(i, STEPS - 1e-3)) / STEPS
      return [u, y(momentAt(turns, gap, u))]
    })
  const both = (y: (now: Moment) => number) => [
    { tone: 'on' as const, lines: [curve('a', y)] },
    { tone: 'off' as const, lines: [curve('b', y)] },
  ]
  const zero = { tone: 'guide' as const, lines: [[[0, 0], [1, 0]] as Dot[]] }
  const peak = peakFlux(turns)
  const high = Math.max(0.37, 1.12 * peak)
  const all = (['a', 'b'] as const).flatMap((push) => curve(push, (n) => n.stays + n.sent))
  const most = Math.max(...all.map(([, v]) => Math.abs(v)))
  const tall = Math.min(TALLEST, Math.max(17, 1.12 * most))
  const tip = momentAt(turns, gap, 0.5 - 1e-6).stays

  const current: Lane = {
    id: 'current',
    no: 1,
    title: '左边的电流',
    note: most > TALLEST ? <>最高 <em className="is-bad">{most > 99 ? '>99' : most.toFixed(0)} A</em></> : note ?? '涂色送到右边，虚线留在左边',
    share: 1.25,
    y: [-tall, tall],
    traces: [zero, ...both((n) => n.stays + n.sent), { tone: 'guide', dashed: true, lines: [curve('a', (n) => n.stays), curve('b', (n) => n.stays)] }],
    draw: (px, py) => (
      <>
        {(['a', 'b'] as const).map((push) => {
          const line = [...curve(push, (n) => n.stays + n.sent), ...curve(push, (n) => n.stays).reverse()]
          return <path key={push} className={`sand-share is-${push}`} d={`${line.map(([u, v], i) => `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(v).toFixed(1)}`).join('')}Z`} />
        })}
        {left ? (
          <>
            <rect className="g-band is-goal" x={px(0.44)} width={px(0.56) - px(0.44)} y={py(left[1])} height={py(left[0]) - py(left[1])} />
            <circle className={`sand-tip-dot${tip < left[0] || tip > left[1] ? ' is-bad' : ''}`} cx={px(0.5)} cy={py(Math.min(tip, tall))} r="6" />
          </>
        ) : null}
      </>
    ),
  }
  if (waves === 'winding') return [current]
  return [
      { id: 'volts', no: 2, title: '副边的电压', note: '±49 V，没变', share: 0.5, y: [-62, 62], traces: [zero, ...both((n) => n.volts)] },
      {
        id: 'flux',
        no: 2,
        title: '磁芯里的磁（磁密）',
        note: <>最高 <em className={peak > FULL ? 'is-bad' : undefined}>{peak.toFixed(2)} T</em>，超过 {FULL.toFixed(2)} 就满</>,
        share: 1,
        y: [-high, high],
        bands: [{ from: -FULL, to: FULL }],
        traces: [zero, ...both((n) => n.flux)],
      },
      current,
    ]
}

