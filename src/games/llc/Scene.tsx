import { useMemo, type ReactNode } from 'react'
import { FullBridge, No, type SwitchState } from '../full-bridge/FullBridge'
import { Tank } from '../full-bridge/Tank'
import { TANK_ROOM } from '../full-bridge/tank'
import { useReducedMotion } from '../kit/hooks'
import { Pause } from '../kit/Pause'
import { Scope, type Lane, type Tone } from '../kit/Scope'
import '../kit/snug.css'
import { usePlayhead } from '../kit/usePlayhead'
import { cycleOf, loadAmps, rectified, shorts, switching, type Cycle, type Setting } from './cycle'
import { SOFT_VOLTS, TURNS } from './physics'
import { HIGH, LOW } from './tasks'
import { BANG, isGap, PARTS, partAt, SECONDS, timeAt, type Phase } from './timeline'

type Props = {
  setting: Setting
  live: boolean
  load: 'lamp' | 'mast'
  /** The curve under the drawing. */
  hill: ReactNode
  /** The player has committed. A hard turn-on is played from just before it happens. */
  trial?: boolean
  /** Shows only the first push. */
  half?: boolean
  /** Before the start: the screen keeps the waveforms of the last design, and the bus is charged already. */
  idle?: { setting: Setting; name: string; bus: number }
  /** The most that may only run round on the left, in amps. */
  limit?: number
}

const TONES: Record<Phase, Tone> = { a: 'on', b: 'off', gapA: 'guide', gapB: 'guide' }
const FLAGS: Record<Phase, string> = { a: '正推', b: '反推', gapA: '空档', gapB: '空档' }
const PUSHES = { a: '左上、右下通：从左往右推', b: '右上、左下通：从右往左推' }
/** Too little to draw. */
const NONE = 0.15

/** The bridge with its tank, the curve, and the waveforms at the same moment. */
export function Scene({ setting, live, load, hill, trial, half, idle, limit }: Props) {
  const still = useReducedMotion()
  const s = idle?.setting ?? setting
  const { vbus, f, cr, lm, ratio, load: share } = s
  const cycle = useMemo(() => cycleOf({ vbus, f, cr, lm, ratio, load: share }), [vbus, f, cr, lm, ratio, share])
  const turns = ratio ?? TURNS
  /** Where the player chooses the magnetising inductance, it is a part of its own. */
  const magnet = lm !== undefined
  const kind = switching(cycle)
  const until = half ? PARTS[0].to : 1
  const from = trial && kind !== 'soft' ? (still ? PARTS[2].from + 0.02 : PARTS[1].from - 0.04) : half ? 0.06 : 0.33
  const head = usePlayhead(live && !idle, until, SECONDS * until, from)
  const u = Math.min(head.at, until - 1e-6)
  const part = partAt(u)
  const { phase } = part
  const now = cycle.at(timeAt(u, part, cycle))

  /** Volts across the switch that is about to close. */
  const waiting = phase === 'gapA' ? now.low : vbus - now.low
  const bang = !idle && kind !== 'soft' && !isGap(phase) && u - part.from < BANG && !half
  const short = bang && shorts(cycle, vbus)
  const state = idle
    ? '管子没动，母线已带电'
    : bang ? `还有 ${cycle.left.toFixed(0)} V 就接通了！`
    : phase === 'a' || phase === 'b' ? PUSHES[phase]
    : kind === 'hard' ? '空档：电流已经倒流，拉不下来'
    : waiting > SOFT_VOLTS ? '空档：剩下的电流，把电压往下拉'
    : '空档：已经到 0，可以接通了'

  const { lanes, columns } = useMemo(() => waves(cycle, vbus, until, limit), [cycle, vbus, until, limit])
  const notes: Record<string, ReactNode> =
    idle || half ? {}
    : {
        current: kind === 'hard'
          ? <em className="is-bad">关断前就倒流了</em>
          : <>关断时还剩 <em className={kind === 'hot' ? 'is-bad' : undefined}>{cycle.amps.toFixed(0)} A</em></>,
        volts: kind === 'soft' ? '先到 0，再接通' : <em className="is-bad">还有 {cycle.left.toFixed(0)} V 就接通</em>,
      }

  const forward = now.ir > 0
  const primary =
    idle || Math.abs(now.ir) < NONE ? undefined
    : phase === 'a' ? { left: 'upper' as const, right: 'lower' as const, reverse: !forward }
    : phase === 'b' ? { left: 'lower' as const, right: 'upper' as const, reverse: forward }
    // Every switch is open: only the diodes are left, and through them the current goes back into the bus.
    : { left: forward ? 'lower' as const : 'upper' as const, right: forward ? 'upper' as const : 'lower' as const, reverse: true, diodes: ['left' as const, 'right' as const] }
  const [a, b]: SwitchState[] = idle ? ['off', 'off'] : [phase === 'a' ? 'on' : 'off', phase === 'b' ? 'on' : 'off']
  const amps = loadAmps(s, cycle.volts)
  const sent = rectified(now, turns)
  const good = cycle.volts >= LOW && cycle.volts <= HIGH && kind === 'soft'

  return (
    <div className="g-stage fb-scene llc-stage is-snug">
      <div className="llc-left">
        <div className="g-panel llc-bench">
          <p className={`llc-state is-${idle ? 'none' : bang ? 'bang' : isGap(phase) ? 'gap' : phase}`}>
            <span>{state}</span>
            {idle ? null : <Pause head={head} />}
          </p>
          <FullBridge
            switches={{ s1: a, s4: a, s2: b, s3: b }}
            push={idle || isGap(phase) ? 'idle' : (phase as 'a' | 'b')}
            primary={short ? undefined : primary}
            secondary={idle || sent < turns * NONE ? [] : [now.ir > now.im ? 'upper' : 'lower']}
            amps={idle ? { primary: 0, load: 0, spare: 0 } : { primary: now.ir, load: amps, spare: sent < turns * NONE ? -amps : sent - amps, ...(magnet ? { magnet: now.im } : {}) }}
            short={short ? ['left', 'right'] : []}
            charge={u * SECONDS * 2}
            bus={idle?.bus ?? vbus}
            turns={turns}
            magnet={magnet}
            volts={idle ? undefined : cycle.volts}
            mood={idle ? 'sleepy' : good ? 'happy' : 'worried'}
            load={load}
            room={TANK_ROOM}
            bodies
            outputCoil={false}
            label={`带谐振的全桥，母线 ${idle?.bus ?? vbus} 伏。${state}`}
          >
            <Tank bodies outputCoil={false} live={!idle && !short && Math.abs(now.ir) >= NONE} />
            <No x={248} y={77} n={1} />
            <No x={64} y={184} n={2} />
          </FullBridge>
          <small className="llc-colours">颜色只表示往哪边推，不是电线的颜色</small>
        </div>
        {hill}
      </div>
      <Scope
        span={1}
        lanes={lanes.map((l) => ({ ...l, note: notes[l.id] }))}
        columns={columns}
        playhead={idle ? undefined : head}
        flag={{ text: short ? '短路' : bang ? '发热' : FLAGS[phase], tone: bang ? 'heat' : TONES[phase] }}
        dot={idle ? undefined : isGap(phase) ? { lane: 'volts', value: now.low } : { lane: 'current', value: now.ir }}
        lit={part}
        summary={idle ? `${idle.name}的波形` : state}
        foot={idle ? `这是${idle.name}的波形，新的要启动才看得到` : '空档只有 250 ns，画宽了 · 按住可停'}
        faded={Boolean(idle)}
      />
    </div>
  )
}

const STEPS = 48
type Dot = [number, number]

function waves(cycle: Cycle, vbus: number, until: number, limit?: number): { lanes: Lane[]; columns: { from: number; to: number }[] } {
  const parts = PARTS.filter((p) => p.from < until)
  const curve = (p: (typeof PARTS)[number], y: (now: ReturnType<Cycle['at']>) => number): Dot[] =>
    Array.from({ length: STEPS + 1 }, (_, i) => {
      // Just inside the part, so that a jump at its end belongs to the next one.
      const u = p.from + ((p.to - p.from) * Math.min(i, STEPS - 1e-3)) / STEPS
      return [u, y(cycle.at(timeAt(u, p, cycle)))]
    })
  const of = (phases: Phase[], y: (now: ReturnType<Cycle['at']>) => number) =>
    parts.filter((p) => phases.includes(p.phase)).map((p) => curve(p, y))
  const each = (y: (now: ReturnType<Cycle['at']>) => number) => [
    { tone: 'guide' as const, lines: of(['gapA', 'gapB'], y) },
    { tone: 'on' as const, lines: of(['a'], y) },
    { tone: 'off' as const, lines: of(['b'], y) },
  ]
  const coil = each((n) => n.ir)
  const highest = (lines: Dot[][]) => Math.max(...lines.flat().map(([, v]) => Math.abs(v)))
  const peak = highest(coil.flatMap((t) => t.lines))
  const own = parts.map((p) => curve(p, (n) => n.im))
  const tooMuch = limit !== undefined && highest(own) > limit
  const kind = switching(cycle)
  /** Where a switch closes although there is voltage across it. */
  const jumps = kind === 'soft' ? [] : [PARTS[2].from, PARTS[0].from].filter((u) => u < until && until === 1)

  const lanes: Lane[] = [
    {
      id: 'current',
      no: 1,
      title: '线圈里的电流',
      share: 1.35,
      y: [-1.12 * peak, 1.12 * peak],
      traces: [
        { tone: 'guide', lines: [[[0, 0], [1, 0]]] },
        ...coil,
        { tone: 'guide', dashed: true, lines: own },
      ],
      draw: (px, py) => (
        <>
          {parts.filter((p) => !isGap(p.phase)).map((p) => {
            const there = curve(p, (n) => n.ir)
            const back = curve(p, (n) => n.im).reverse()
            return <path key={p.phase} className={`llc-share is-${p.phase}`} d={`${[...there, ...back].map(([t, v], i) => `${i ? 'L' : 'M'}${px(t).toFixed(1)} ${py(v).toFixed(1)}`).join('')}Z`} />
          })}
          {limit === undefined ? null : (
            <>
              <path className={`llc-most${tooMuch ? ' is-bad' : ''}`} d={`M${px(0)} ${py(limit)}H${px(1)}M${px(0)} ${py(-limit)}H${px(1)}`} />
              <text className="s-text is-limit" x={px(0.09)} y={py(-limit) - 5}>虚线是空跑，本例最多 {limit} A</text>
            </>
          )}
          <text className="s-text" x={px(0.1)} y={py(-peak) + 4}>最高 {peak.toFixed(0)} A</text>
          <text className="s-text" x={px(PARTS[2].from) + 6} y={py(peak) + 8}>涂色：送到右边</text>
          {limit === undefined ? <text className="s-text" x={px(PARTS[2].from) + 6} y={py(peak) + 23}>虚线：留在左边</text> : null}
          {until < 1 ? null : <circle className={`llc-left-over${kind === 'soft' ? '' : ' is-bad'}`} cx={px(PARTS[0].to)} cy={py(cycle.amps)} r="6" />}
        </>
      ),
    },
    {
      id: 'volts',
      no: 2,
      title: '左下开关两端的电压',
      share: 1,
      y: [-0.12 * vbus, 1.16 * vbus],
      traces: [
        { tone: 'guide', lines: [[[0, 0], [1, 0]]] },
        ...each((n) => n.low),
        { tone: 'heat', lines: jumps.map((u) => (u ? [[u, cycle.left], [u, 0]] : [[u, vbus - cycle.left], [u, vbus]])) },
      ],
      draw: (px, py) => (
        <>
          <text className="s-text" x={px(0) + 4} y={py(vbus) + 16}>{vbus} V</text>
          {(shorts(cycle, vbus) ? jumps : []).map((u) => (
            <path
              key={u}
              className="llc-bang"
              transform={`translate(${Math.max(px(u), 16)} ${py(u ? cycle.left / 2 : vbus - cycle.left / 2)}) scale(0.55)`}
              d="M0 -34l8 18 18 -11 -7 20 21 7 -21 7 7 20 -18 -11 -8 18 -8 -18 -18 11 7 -20 -21 -7 21 -7 -7 -20 18 11z"
            />
          ))}
        </>
      ),
    },
  ]
  return { lanes, columns: parts.filter((p) => isGap(p.phase)) }
}
