import { useMemo } from 'react'
import { Bench } from '../kit/drawing'
import { Dock, type RoundProps } from '../kit/Game'
import { useSim } from '../kit/hooks'
import { Scope, type Lane } from '../kit/Scope'
import { useHold } from '../kit/useHold'
import { Circuit } from './Circuit'
import { coilAmps } from './physics'

const HENRIES = 680e-6
/** Real seconds per second of play. */
const SLOW = 60e-6
const SPAN = 480e-6
/** The current may leave the path this long, in seconds of play. */
const MERCY = 0.2

/** The path as time, middle and half height, in seconds and amps. */
const KNOTS: [number, number, number][] = [
  [0, 0.9, 1.3], [110e-6, 1.35, 0.9], [190e-6, 1.55, 0.6], [290e-6, 1.1, 0.55], [390e-6, 1.7, 0.55], [SPAN, 1.4, 0.55],
]
function pathAt(t: number): [number, number] {
  const i = Math.max(1, KNOTS.findIndex(([at]) => at >= t))
  const [a, b] = [KNOTS[i - 1], KNOTS[i]]
  const k = Math.min(1, (t - a[0]) / (b[0] - a[0]))
  const [mid, half] = [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
  return [mid - half, mid + half]
}

const WHY = {
  high: { title: '电流太大了', hint: '按得太久。快到绿带上边就松手，电流会慢慢降下来。真机上，电流冲得太高，磁芯会饱和，管子可能当场烧坏。' },
  low: { title: '电流太小了', hint: '松手太久。往下掉的时候，及时再按住。真机上，电流接不上，输出电压就会往下掉。' },
}

/** Round 2, first step: the player is the switch. */
export function ByHand({ nextStep, fail, live, misses }: RoundProps) {
  const { down, release, press, button } = useHold(live)
  // Two or three misses slow the whole world down.
  const pace = Math.max(0.64, 1 - misses * 0.12)
  const s = useSim(
    live,
    () => ({ t: 0, amps: 0, moved: 0, trail: [] as { on: boolean; line: [number, number][] }[], bad: 0, end: '' as '' | 'high' | 'low' | 'home', after: 0 }),
    (s, dt) => {
      if (s.end !== '') {
        s.after += dt
        if (s.after < 0.8) return
        if (s.end !== 'home') return fail(WHY[s.end])
        release()
        return nextStep()
      }
      if (s.t === 0 && !down) return
      const d = dt * pace * SLOW
      const part = s.trail.at(-1)
      if (part?.on !== down) s.trail.push({ on: down, line: [[s.t, s.amps]] })
      s.t = Math.min(SPAN, s.t + d)
      s.amps = coilAmps(s.amps, HENRIES, down, d)
      s.moved += dt * 6
      s.trail.at(-1)!.line.push([s.t, s.amps])
      const [low, high] = pathAt(s.t)
      s.bad = s.amps > high || s.amps < low ? s.bad + dt : 0
      if (s.bad > MERCY) s.end = s.amps > high ? 'high' : 'low'
      else if (s.t >= SPAN) s.end = 'home'
    },
  )
  const waiting = s.t === 0
  const on = down && s.end === ''
  const state = waiting ? '按住就接通，松手就断开'
    : s.end === 'home' ? '走完了！'
    : on ? '接通：电池送电，电流往上爬'
    : s.amps > 0.02 ? '断开：电流绕着圈，慢慢降' : '断开：电流转完了'

  const path = useMemo<Lane['draw']>(() => (px, py) => {
    const at = Array.from({ length: 49 }, (_, i) => (SPAN * i) / 48)
    const side = (n: 0 | 1) => at.map((t): string => `${px(t).toFixed(1)} ${py(pathAt(t)[n]).toFixed(1)}`)
    return (
      <>
        <path className="coil-path" d={`M${side(1).join('L')}L${side(0).reverse().join('L')}Z`} />
        <text className="s-text is-limit" x={px(SPAN) - 2} y={py(2.75)} textAnchor="end">本例：别走出绿带</text>
      </>
    )
  }, [])
  const lines = (on: boolean) => s.trail.filter((p) => p.on === on).map((p) => p.line)
  const lanes: Lane[] = [
    {
      id: 'switch', no: 1, title: '开关：你的手', share: 0.7, y: [0, 1],
      traces: [
        { tone: 'off', lines: lines(false).map((l) => [[l[0][0], 0], [l[l.length - 1][0], 0]]) },
        { tone: 'on', lines: lines(true).map((l) => [[l[0][0], 0], [l[0][0], 1], [l[l.length - 1][0], 1], [l[l.length - 1][0], 0]]), fill: 0 },
      ],
    },
    { id: 'current', no: 2, title: '线圈里的电流', share: 2.6, y: [-0.1, 3.1], draw: path, traces: [{ tone: 'off', lines: lines(false) }, { tone: 'on', lines: lines(true) }] },
  ]

  return (
    <>
      <div className="g-stage d-stage coil-hands" onPointerDown={press} onContextMenu={(e) => e.preventDefault()} data-amps={s.amps.toFixed(3)} data-time={(s.t * 1e6).toFixed(1)}>
        <Bench state={state} tone={waiting || s.end ? undefined : on ? 'on' : 'off'}>
          <Circuit
            closed={on} loop={on ? 'closed' : s.amps > 0.02 && s.end === '' ? 'round' : undefined} amps={s.amps} moved={s.moved}
            henries={HENRIES} valve={{ place: 'coil', up: true }}
            mood={s.end === 'home' ? 'happy' : s.end ? 'dead' : s.bad > 0 ? 'worried' : waiting ? 'sleepy' : 'happy'}
            label="刚接好的电路：断开时，电流经过单向阀绕圈"
          />
        </Bench>
        <Scope
          span={SPAN} lanes={lanes} columns={[]} at={s.t} flag={{ text: on ? '通' : '断', tone: on ? 'on' : 'off' }}
          dot={{ lane: 'current', value: s.amps }} summary={`线圈电流 ${s.amps.toFixed(1)} 安，绿带 ${pathAt(s.t).map((v) => Math.max(0, v).toFixed(1)).join(' 到 ')} 安`}
          foot="慢放约 1.7 万倍"
        />
      </div>
      <Dock>
        <button ref={button} type="button" data-main-control className={`g-btn coil-hold${on ? ' is-down' : ''}`} onPointerDown={press} onContextMenu={(e) => e.preventDefault()}>
          {waiting ? '按住，接通' : on ? '接通中…松手就断开' : '按住，再接通'}
        </button>
      </Dock>
    </>
  )
}
