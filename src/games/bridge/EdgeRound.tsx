import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Bars, Load, Progress, Scene } from './art'
import { cycleAt } from './cycle'
import { layout } from './layout'
import { conductsTogether, outputVolts } from './physics'

const RATIO = 8
/** The lamp wants at least this. */
const ENOUGH = 46
const DARK = 43
const MAX = 400
const WIDE = 360
/** Four gates, never quite alike. */
const GATES = [
  { name: '左上', slow: 0.72 },
  { name: '左下', slow: 1 },
  { name: '右上', slow: 0.86 },
  { name: '右下', slow: 0.6 },
]
/** Time the slowest gate needs, in ns, over seconds of play. */
const JOBS: { kHz: number; last: number; slowest: [number, number][] }[] = [
  { kHz: 100, last: 10, slowest: [[0, 120], [2, 120], [4.5, 190], [6, 190], [8, 110], [9.5, 110], [12, 215], [14, 215], [16, 120]] },
  { kHz: 200, last: 12, slowest: [[0, 70], [2, 70], [4.5, 118], [6, 118], [8, 60], [9, 60], [11.5, 124], [13, 124], [15, 70]] },
]
function slowestAt(path: [number, number][], t: number) {
  const time = t % path[path.length - 1][0]
  const i = path.findIndex(([at]) => at > time)
  const [t0, v0] = path[i - 1]
  const [t1, v1] = path[i]
  return v0 + ((v1 - v0) * (time - t0)) / (t1 - t0)
}

const WHY = {
  flood: { title: '空档不够，母线短路了', hint: '最慢的那扇还没关严，对面就开了。真的 400 V 母线这样短路，管子会炸裂伤人。橙线要一直留在最慢那扇的右边。' },
  dark: { title: '空档太长，灯灭了', hint: '等的时间太多，推的时间就少了。来回得越快，空档越要短。' },
}

/** Round 2: the dead time is a number now. It has to clear the slowest gate and stay short. */
export function RideTheEdge({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [dead, setDead] = useKept(kept, 'dead', WIDE)
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const still = useReducedMotion()
  const job = JOBS[step]
  const target = outputVolts(RATIO, dead * 1e-9, job.kHz * 1e3)

  const s = useSim(
    live,
    () => ({ t: -1, slowest: JOBS[step].slowest[0][1], volts: target, held: 0, low: 0, time: 0, closest: 1e3, party: 0, end: '' as '' | keyof typeof WHY, after: 0 }),
    (s, dt) => {
      if (s.end !== '') {
        s.after += dt
        s.volts = ease(s.volts, 0, dt, 0.2)
        if (s.after > 0.95) {
          // The gap that just failed would fail again before anyone could move it.
          setDead(WIDE)
          fail(WHY[s.end])
        }
        return
      }
      if (!still) s.time += dt
      if (s.party > 0) {
        s.party -= dt
        if (s.party > 0) return
        if (step === JOBS.length - 1) return win(`最险的时候，还剩 ${s.closest.toFixed(0)} ns 余量。真机的空档通常一次定好，按最慢的情况再加余量，不会贴着边调。`)
        Object.assign(s, { t: -1, held: 0, low: 0, closest: 1e3, slowest: JOBS[step + 1].slowest[0][1] })
        return nextStep()
      }
      // The gates start to drift once the lamp has been bright for a moment.
      if (s.t >= 0) s.t += dt
      s.slowest = slowestAt(job.slowest, Math.max(0, s.t))
      s.volts = ease(s.volts, target, dt, 0.15)
      if (conductsTogether(dead, s.slowest)) {
        s.end = 'flood'
        return
      }
      if (s.volts >= ENOUGH - 0.05) {
        if (s.t < 0) s.t = 0
        s.held += dt
        s.closest = Math.min(s.closest, dead - s.slowest)
      }
      s.low = s.volts < DARK ? s.low + dt : 0
      if (s.low > 5) s.end = 'dark'
      if (s.held >= job.last) s.party = 1
    },
  )

  const L = layout(width, height)
  const flood = s.end === 'flood'
  const joy = s.party > 0
  const share = 2 * dead * 1e-9 * job.kHz * 1e3
  const c = cycleAt(s.time, 0.12 + share * 0.9)
  const good = s.volts >= ENOUGH - 0.05 && s.end === ''
  const near = dead - s.slowest < 22
  return (
    <>
      <Stage wide>
        <div className="g-scope lock-scene" ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-slowest={s.slowest.toFixed(0)} data-volts={s.volts.toFixed(2)} data-end={s.end}
              aria-label={`最慢的闸要 ${s.slowest.toFixed(0)} 纳秒才关严，空档 ${dead} 纳秒，输出 ${s.volts.toFixed(1)} 伏，至少要 ${ENOUGH} 伏`}>
              <Scene L={L} a={flood ? 1 : c.a} b={flood ? 1 : c.b} push={c.push} level={c.level} turn={c.swing} flood={flood}>
                <Load L={L} kind="lamp" volts={s.volts} glow={good ? 1 : Math.max(0.05, 1 - (ENOUGH - s.volts) / 5)} ring={joy ? 1 : s.held / job.last} good={good}
                  mood={flood ? 'dead' : good ? 'happy' : s.volts < DARK ? 'sleepy' : 'worried'} />
              </Scene>
              <Bars L={L} dead={dead} max={MAX} share={share} note={`${(share * 100).toFixed(0)}%`} gates={GATES.map((g) => ({ name: g.name, shut: s.slowest * g.slow }))} />
              <Progress x={L.w - 62} y={13} share={joy ? 1 : s.held / job.last} />
            </svg>
          ) : null}
          <span className="g-plot-title">
            {flood ? '短路了！' : s.end === 'dark' ? '灯灭了' : joy ? '稳住了！' : !good ? `灯不够亮，至少要 ${ENOUGH} V` : near ? '快撞上了，往右让一让' : '闸的快慢在变，留够余量'}
          </span>
        </div>
      </Stage>
      <Dock>
        <Slider label="空档" hint="这边开始关，到对面打开，隔多久" unit="ns" value={dead} onChange={setDead} min={20} max={MAX} step={5} ends={['短', '长']} />
      </Dock>
    </>
  )
}
