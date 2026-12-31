import { useMemo, type ReactNode } from 'react'
import { board, type Arm, type Leg, type SwitchName } from '../full-bridge/board'
import { FullBridge, No, type SwitchState } from '../full-bridge/FullBridge'
import { COIL_ROOM, coilIn } from '../full-bridge/tank'
import { SeriesCoil } from '../full-bridge/Tank'
import { useReducedMotion } from '../kit/hooks'
import { Pause } from '../kit/Pause'
import { Scope, type Lane, type Tone } from '../kit/Scope'
import '../kit/snug.css'
import { usePlayhead } from '../kit/usePlayhead'
import { FULL_LOAD_OHMS, HALF, RATIO, shorts, type Cycle, type Moment } from './physics'
import { SOFT_VOLTS } from './tasks'
import { isOpen, partAt, partsOf, placeOf, SECONDS, timeAt, type Part, type Phase } from './timeline'

/** `push` shows what sets the output, `swing` how the switch voltages come down. */
export type View = 'push' | 'swing'

type Props = {
  cycle: Cycle
  view: View
  live: boolean
  load: 'lamp' | 'mast'
  happy: boolean
  /** Under the drawing. */
  panel: ReactNode
  /** The player has committed: play from just before the left leg opens. */
  trial?: boolean
  /** Shows only the first push. */
  half?: boolean
  /** Before the start: the screen keeps the waveforms of the last design, and the bus is charged already. */
  idle?: { name: string; bus: number }
}

const TONES: Record<Phase, Tone> = { a: 'on', b: 'off', left: 'guide', right: 'guide', round: 'guide' }
const FLAGS: Record<Phase, string> = { a: '正推', b: '反推', left: '空档', right: '空档', round: '转圈' }
/** Too little to draw, in amperes. */
const NONE = 0.12
/** For so long, on the screen, a switch that closed with voltage across it is shown hot. */
const SPARK = 0.05
const STAR = 'M0 -34l8 18 18 -11 -7 20 21 7 -21 7 7 20 -18 -11 -8 18 -8 -18 -18 11 7 -20 -21 -7 21 -7 -7 -20 18 11z'
const OPTIONS = { bodies: true }
const { pins, link } = board(COIL_ROOM, OPTIONS)
const [[coilX, coilY]] = coilIn(link).pins.seriesCoil
const middle = (s: SwitchName) => [pins[s][0][0], (pins[s][0][1] + pins[s][1][1]) / 2]

/** Heat, and nothing worse: the star is kept for a short. */
const Glow = ({ at: [x, y] }: { at: number[] }) => <circle className="ps-glow" cx={x} cy={y} r="19" />

const flip = (arm: Arm): Arm => (arm === 'upper' ? 'lower' : 'upper')
/** Which switch of each leg is on, or was on last while the leg is open. */
const armsIn = ({ phase, second }: Part): Record<Leg, Arm> => {
  const left: Arm = phase === 'left' ? 'lower' : 'upper'
  const right: Arm = phase === 'round' ? 'upper' : 'lower'
  return second ? { left: flip(left), right: flip(right) } : { left, right }
}
const NAMES: Record<Leg, Record<Arm, SwitchName>> = { left: { upper: 's1', lower: 's2' }, right: { upper: 's3', lower: 's4' } }

/** Volts across the switch of a leg that closes next. */
const waitingOn = (leg: Leg, now: Moment, second: boolean, vbus: number) => (second ? now[leg] : vbus - now[leg])
const overOf = (cycle: Cycle, leg: Leg) => (leg === 'left' ? cycle.leftOver : cycle.rightOver)

/** The bridge, a panel of the round, and the waveforms at the same moment. */
export function Scene({ cycle, view, live, load, happy, panel, trial, half, idle }: Props) {
  const still = useReducedMotion()
  const { vbus, dead, load: share, shift } = cycle.setting
  const parts = useMemo(() => partsOf(cycle, view === 'swing'), [cycle, view])
  const until = half ? parts[1].to : 1
  const hard = cycle.leftOver >= SOFT_VOLTS || cycle.rightOver >= SOFT_VOLTS
  const from = !trial || view === 'push' ? 0.06 : still && hard ? parts[5].from + 0.02 : parts[4].from - 0.03
  const head = usePlayhead(live && !idle, until, SECONDS * until, from)
  const u = Math.min(head.at, until - 1e-6)
  const part = partAt(parts, u)
  const { phase, second } = part
  const now = cycle.at(timeAt(u, part))

  /** A leg that has just closed although there was voltage left. */
  const closed: Leg | undefined = phase === 'a' || phase === 'b' ? 'left' : phase === 'round' ? 'right' : undefined
  const spark = !idle && !half && closed && overOf(cycle, closed) >= SOFT_VOLTS && u - part.from < SPARK ? closed : undefined
  const short = spark === 'left' && shorts(cycle)
  const arms = armsIn(part)
  const pushing = (phase === 'a' || phase === 'b') && now.vp !== 0
  const state = idle ? '管子没动，母线已带电' : stateOf()

  function stateOf() {
    if (short) return '左边上下直通：母线短路！'
    if (spark) return `${spark === 'left' ? '左边' : '右边'}还有 ${overOf(cycle, spark).toFixed(0)} V 就接通，发热！`
    if (phase === 'round') return `${arms.left === 'upper' ? '上' : '下'}面两只通：没人推，电流转圈`
    if (isOpen(phase)) {
      const leg = phase as Leg
      const name = leg === 'left' ? '左边' : '右边'
      if (waitingOn(leg, now, second, vbus) < SOFT_VOLTS) return `${name}断开：已经到 0，可以接通了`
      const back = leg === 'left' ? now.i * (second ? -1 : 1) > 0 : now.i * (second ? -1 : 1) < 0
      if (back) return `${name}断开：电流用完，电压弹回去了`
      return leg === 'left' ? '左边断开：只剩串联线圈在拉' : '右边断开：输出线圈在帮忙拉'
    }
    if (!pushing) return `${phase === 'a' ? '左上、右下' : '右上、左下'}通：电流先掉头`
    return phase === 'a' ? '左上、右下通：从左往右推' : '右上、左下通：从右往左推'
  }

  const switches: Record<SwitchName, SwitchState> = { s1: 'off', s2: 'off', s3: 'off', s4: 'off' }
  if (!idle) for (const leg of ['left', 'right'] as const) if (phase !== leg) switches[NAMES[leg][arms[leg]]] = 'on'

  // In an open leg the current takes the diode that lets it through: up into the bus, or up from its return.
  const forward = now.i > 0
  const through: Record<Leg, Arm> = {
    left: phase === 'left' ? (forward ? 'lower' : 'upper') : arms.left,
    right: phase === 'right' ? (forward ? 'upper' : 'lower') : arms.right,
  }
  const primary =
    idle || short || Math.abs(now.i) < NONE ? undefined
    : { ...through, reverse: through.left === through.right || through.left === 'upper' ? !forward : forward, diodes: isOpen(phase) ? [phase as Leg] : [] }
  const amps = (cycle.volts / FULL_LOAD_OHMS) * share
  const sent = RATIO * (now.i - now.im)
  const halves = idle || short ? [] : (['upper', 'lower'] as const).filter((h) => now.out + (h === 'upper' ? sent : -sent) > 2)

  const { lanes, columns } = useMemo(() => waves(cycle, parts, view, until), [cycle, parts, view, until])
  const landing = (leg: Leg) => {
    const over = overOf(cycle, leg)
    if (leg === 'left' && shorts(cycle)) return <em className="is-bad">上下直通</em>
    return over < SOFT_VOLTS ? '先到 0，再接通' : <em className="is-bad">还有 {over.toFixed(0)} V 就接通</em>
  }
  const notes: Record<string, ReactNode> =
    idle || half ? {}
    : view === 'push' ? { legs: `错开 ${(shift * 180).toFixed(0)}°`, winding: `±${vbus} V` }
    : { left: landing('left'), right: landing('right'), current: `左边断开时剩 ${Math.max(0, cycle.leftAmps).toFixed(1)} A` }

  const tone: Tone = spark ? 'heat' : pushing ? TONES[phase] : 'guide'
  const dot =
    view === 'swing' && isOpen(phase)
      ? { lane: phase, value: vbus - now[phase as Leg] }
      : { lane: 'current', value: now.i }

  return (
    <div className="g-stage fb-scene ps-stage is-snug">
      <div className="ps-left">
        <div className="g-panel ps-bench">
          <p className={`ps-state is-${idle ? 'none' : spark ? 'spark' : pushing ? phase : 'idle'}`}>
            <span>{state}</span>
            {idle ? null : <Pause head={head} />}
          </p>
          <FullBridge
            {...OPTIONS}
            switches={switches}
            push={pushing && !idle ? (phase as 'a' | 'b') : 'idle'}
            primary={primary}
            secondary={halves}
            amps={idle ? { primary: 0, load: 0, spare: 0 } : { primary: now.i, load: amps, spare: now.out - amps }}
            short={short ? ['left'] : []}
            charge={u * SECONDS * 2}
            bus={idle?.bus ?? vbus}
            turns={RATIO}
            volts={idle ? undefined : cycle.volts}
            mood={idle ? 'sleepy' : happy ? 'happy' : 'worried'}
            load={load}
            room={COIL_ROOM}
            coilName="输出线圈"
            label={`移相全桥，母线 ${idle?.bus ?? vbus} 伏。${state}`}
          >
            <SeriesCoil {...OPTIONS} live={!!primary} />
            {view === 'push' ? <No x={pins.primary[0][0] - 20} y={45} n={2} /> : (
              <>
                <No x={64} y={82} n={1} />
                <No x={pins.s3[0][0] + 26} y={48} n={2} />
              </>
            )}
            <No x={coilX + 18} y={coilY - 19} n={3} />
            {spark && !short ? <Glow at={middle(NAMES[spark][arms[spark]])} /> : null}
          </FullBridge>
          <small className="ps-colours">颜色只表示往哪边推，不是电线的颜色</small>
        </div>
        {panel}
      </div>
      <Scope
        span={1}
        lanes={lanes.map((l) => ({ ...l, note: notes[l.id] }))}
        columns={columns}
        playhead={idle ? undefined : head}
        flag={{ text: short ? '短路' : spark ? '发热' : FLAGS[phase], tone }}
        dot={idle ? undefined : dot}
        lit={part}
        summary={idle ? `${idle.name}的波形` : state}
        foot={idle ? `这是${idle.name}的波形，新的要启动才看得到` : `空档只有 ${(dead * 1e9).toFixed(0)} ns，画宽了 · 按住可停`}
        faded={Boolean(idle)}
      />
    </div>
  )
}

type Dot = [number, number]
const STEPS = 40

function waves(cycle: Cycle, all: Part[], view: View, until: number): { lanes: Lane[]; columns: { from: number; to: number }[] } {
  const { vbus } = cycle.setting
  const parts = all.filter((p) => p.from < until)
  const curve = (p: Part, y: (now: Moment) => number): Dot[] =>
    Array.from({ length: STEPS + 1 }, (_, i) => {
      // Just inside the part, so that a jump at its end belongs to the next one.
      const u = p.from + ((p.to - p.from) * Math.min(Math.max(i, 1e-2), STEPS - 1e-2)) / STEPS
      return [u, y(cycle.at(timeAt(u, p)))]
    })
  const each = (y: (now: Moment) => number) =>
    (['guide', 'on', 'off'] as const).map((tone) => ({ tone, lines: parts.filter((p) => TONES[p.phase] === tone).map((p) => curve(p, y)) }))
  const zero = { tone: 'guide' as const, lines: [[[0, 0], [1, 0]]] as Dot[][] }

  const current = each((n) => n.i)
  const peak = Math.max(...current.flatMap((t) => t.lines.flat().map(([, v]) => Math.abs(v))))
  const opened = parts.filter((p) => p.phase === 'left')
  const amps: Lane = {
    id: 'current',
    no: 3,
    title: '串联线圈的电流',
    share: 1.15,
    y: [-1.15 * peak, 1.15 * peak],
    traces: [zero, ...current],
    draw: (px, py) => (
      <>
        <text className="s-text" x={px(1) - 4} y={py(peak) + 10} textAnchor="end">{until < 1 ? '' : `最高 ${peak.toFixed(0)} A`}</text>
        {view === 'push' ? null : opened.map((p) => <circle key={p.from} className="ps-rest" cx={px(p.from) + (p.second ? 0 : 5)} cy={py(cycle.at(p.start).i)} r="5.5" />)}
      </>
    ),
  }
  const columns = parts.filter((p) => isOpen(p.phase))

  if (view === 'swing') {
    const lane = (leg: Leg, no: number): Lane => {
      const over = overOf(cycle, leg)
      const closes = over < SOFT_VOLTS ? [] : parts.filter((p) => p.phase === leg)
      return {
        id: leg,
        no,
        title: `${leg === 'left' ? '左上' : '右上'}两端的电压`,
        share: 1,
        y: [-0.1 * vbus, 1.14 * vbus],
        traces: [
          zero,
          ...each((n) => vbus - n[leg]),
          { tone: 'heat', lines: closes.map((p) => (p.second ? [[p.to, vbus - over], [p.to, vbus]] : [[p.to, over], [p.to, 0]])) },
        ],
        draw: (px, py) => (
          <>
            <text className="s-text" x={px(1) - 4} y={py(vbus / 2) + 5} textAnchor="end">{vbus} V</text>
            {(leg === 'left' && shorts(cycle) ? closes : []).map((p) => (
              <path key={p.from} className="ps-star" transform={`translate(${px(p.to)} ${py(p.second ? vbus - over / 2 : over / 2)}) scale(0.4)`} d={STAR} />
            ))}
          </>
        ),
      }
    }
    return { lanes: [lane('left', 1), lane('right', 2), amps], columns }
  }

  /** The stretches in which one switch of a leg is on, as blocks in the row of that leg. */
  const rows: Record<Leg, number> = { left: 1.2, right: 0 }
  const blocks = (['left', 'right'] as const).flatMap((leg) => {
    const found: { name: SwitchName; from: number; to: number; row: number }[] = []
    for (const p of parts) {
      if (p.phase === leg) continue
      const name = NAMES[leg][armsIn(p)[leg]]
      const last = found[found.length - 1]
      if (last?.name === name && Math.abs(last.to - p.from) < 1e-9) last.to = p.to
      else found.push({ name, from: p.from, to: p.to, row: rows[leg] })
    }
    return found
  })
  const TEXT: Record<SwitchName, string> = { s1: '左上', s2: '左下', s3: '右上', s4: '右下' }
  const box = ({ from, to, row }: (typeof blocks)[number]): Dot[] => [[from, row], [from, row + 1], [to, row + 1], [to, row]]
  const turns = parts.filter((p) => (p.phase === 'a' || p.phase === 'b') && cycle.lost > 0.02)
    .map((p) => ({ from: p.from, to: placeOf(p.start + cycle.lost * HALF, p) }))
  return {
    columns,
    lanes: [
      {
        id: 'legs',
        no: 1,
        title: '上下同色，才有人推',
        share: 1.15,
        y: [0, 2.2],
        traces: [
          ...(['on', 'off'] as const).flatMap((tone) =>
            [1.2, 0].map((row) => ({ tone, fill: row, lines: blocks.filter((b) => b.row === row && (b.name === 's1' || b.name === 's4') === (tone === 'on')).map(box) }))),
        ],
        draw: (px, py) =>
          blocks.map((b) =>
            px(b.to) - px(b.from) < 34 ? null : (
              <text key={`${b.name} ${b.from}`} className="s-text" x={(px(b.from) + px(b.to)) / 2} y={py(b.row + 0.5) + 5} textAnchor="middle">{TEXT[b.name]}</text>
            )),
      },
      {
        id: 'winding',
        no: 2,
        title: '变压器两端的电压',
        share: 1,
        y: [-1.15 * vbus, 1.15 * vbus],
        traces: [zero, ...each((n) => n.vp).map((t) => (t.tone === 'guide' ? t : { ...t, fill: 0 }))],
        draw: (px, py) =>
          turns.map((t) => (
            <rect key={t.from} className="ps-turn" x={px(t.from)} width={Math.max(0, px(t.to) - px(t.from))} y={py(vbus)} height={py(-vbus) - py(vbus)} />
          )),
      },
      amps,
    ],
  }
}
