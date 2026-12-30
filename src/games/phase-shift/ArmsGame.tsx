import { useState } from 'react'
import type { GameProps } from '../../levels/types'
import { Dock, Game, type Failure, type Round, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Plot } from '../kit/Plot'
import { Slider } from '../kit/Slider'
import { squareWave } from '../kit/wave'
import './arm.css'
import { Market, type Hand } from './art'
import { laggingLeft, laggingRest, leadingLeft, settle, turnOnWatts } from './physics'

const VOUT = 48
const NEAR = 1.5
/** Further off than this for a while and the lamps go out or burn. */
const FAR = 5
const frac = (x: number) => x - Math.floor(x)

type Clock = [seconds: number, value: number][]
const follow = (clock: Clock, t: number) => {
  const i = clock.findIndex(([at]) => at > t)
  if (i < 0) return clock[clock.length - 1][1]
  if (i === 0) return clock[0][1]
  const [t0, v0] = clock[i - 1]
  const [t1, v1] = clock[i]
  return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)
}
const endOf = (clock: Clock) => clock[clock.length - 1][0]

const LOW = (hint: string): Failure => ({ title: '夜市的灯灭了', hint: `输出太低。${hint}` })
const HIGH: Failure = { title: '灯泡烧了', hint: '输出太高。两只手少错开一点，把移相角往回收。真机上，过高的输出会烧坏后面的设备。' }

/** Where a hand is when it moves in one jump. The left one goes up at 0, the right one at `shift / 2`. */
const jump = (phase: number): Hand => {
  const up = frac(phase) < 0.5
  return { height: up ? 1 : 0, held: up ? 'top' : 'bottom', slam: 0, heat: 0 }
}
/** Rounded off, so that a jump does not look like a glitch. */
const swing = (phase: number): Hand => {
  const p = frac(phase)
  const into = Math.min(1, (p % 0.5) / 0.045)
  const k = into * into * (3 - 2 * into)
  const h = jump(phase)
  return { ...h, height: h.height ? k : 1 - k, held: into < 1 ? null : h.held }
}

/* —— Round 1: one slider, the clock of the hands never changes —— */

const PERIOD = 2.6
const STILL_AT = 0.12
const HOLD = 1.2
const WORLDS: { shift: number; load: Clock; vbus: Clock }[] = [
  { shift: 40, load: [[0, 0.3]], vbus: [[0, 400]] },
  { shift: 118, load: [[0, 0.3], [1, 0.3], [4.5, 0.7], [6.5, 0.7], [9, 1], [11, 1], [14, 0.4], [16, 0.4], [18.5, 0.8], [20, 0.8]], vbus: [[0, 400]] },
  { shift: 130, load: [[0, 0.8]], vbus: [[0, 400], [1, 400], [7, 340], [10, 340], [14, 400], [15.5, 400]] },
]
/** Where "now" is in the plot, in periods. */
const NOW = 0.62
const SPAN = 1.7

/** The two pushes of each period, and the start of each that only turns the current round. */
function pushes(phase: number, shift: number, lost: number) {
  const out: { from: number; to: number; up: boolean; idle: boolean }[] = []
  for (let k = -2; k < 5; k++) {
    const at = k / 2 - phase + NOW
    const parts = [
      { from: at, to: at + lost / 2, idle: true },
      { from: at + lost / 2, to: at + shift / 2, idle: false },
    ]
    for (const p of parts) {
      const from = Math.max(0, p.from)
      const to = Math.min(SPAN, p.to)
      if (to > from) out.push({ from, to, idle: p.idle, up: k % 2 === 0 })
    }
  }
  return out
}

function FindTheAngle({ step, nextStep, win, fail, live }: RoundProps) {
  const [degrees, setDegrees] = useState(WORLDS[step].shift)
  const still = useReducedMotion()
  const s = useSim(
    live,
    () => ({ shift: degrees / 180, volts: step ? VOUT : settle(degrees / 180, 0.3, 400).volts, load: WORLDS[step].load[0][1], vbus: 400, phase: STILL_AT, roll: 0, passed: -1, run: -1, hold: 0, low: 0, high: 0, end: '' as '' | 'low' | 'high', after: 0, party: 0, from: degrees, to: degrees }),
    (s, dt) => {
      // A slow device can run more ticks before the next step is on screen. They must not count towards it.
      if (s.passed === step) return
      if (!still) {
        s.phase = frac(s.phase + dt / PERIOD)
        s.roll += dt * 1.1
      }
      if (s.end !== '') {
        s.after += dt
        if (s.after > 1.2) fail(s.end === 'high' ? HIGH : LOW(step === 2 ? '输入电压掉了，两只手就要多错开一点。' : '用电多了，两只手就要多错开一点。'))
        return
      }
      const world = WORLDS[step]
      if (s.party > 0) {
        s.party -= dt
        if (s.party > 0) return
        if (step === WORLDS.length - 1) return win(`最后这一段，你的移相角在 ${s.from.toFixed(0)}° 到 ${s.to.toFixed(0)}° 之间来回调。`)
        Object.assign(s, { passed: step, run: -1, hold: 0, low: 0, high: 0 })
        return nextStep()
      }
      s.shift = ease(s.shift, degrees / 180, dt, 0.08)
      const t = Math.max(0, s.run)
      s.load = ease(s.load, follow(world.load, t), dt, 0.3)
      s.vbus = ease(s.vbus, follow(world.vbus, t), dt, 0.2)
      s.volts = ease(s.volts, settle(s.shift, s.load, s.vbus).volts, dt, 0.12)
      const off = s.volts - VOUT
      s.high = off > FAR ? s.high + dt : 0
      if (s.high > 0.9) s.end = 'high'
      if (s.run < 0) {
        s.hold = Math.abs(off) <= NEAR ? s.hold + dt : 0
        if (step === 0 && s.hold > HOLD) s.party = 0.9
        else if (step > 0 && s.hold > 0.5) Object.assign(s, { run: 0, from: degrees, to: degrees })
        return
      }
      s.run += dt
      s.from = Math.min(s.from, degrees)
      s.to = Math.max(s.to, degrees)
      s.low = off < -FAR ? s.low + dt : 0
      if (s.low > 1.1) s.end = 'low'
      else if (s.run > Math.max(endOf(world.load), endOf(world.vbus))) s.party = 0.9
    },
  )

  const good = Math.abs(s.volts - VOUT) <= NEAR
  const { lost } = settle(s.shift, s.load, s.vbus)
  const world = WORLDS[step]
  const progress = s.party > 0 ? 1 : step === 0 ? Math.min(1, s.hold / HOLD) : Math.max(0, s.run) / Math.max(endOf(world.load), endOf(world.vbus))
  const row = (wave: [number, number][], at: number): [number, number][] => wave.map(([x, y]) => [x, y + at])
  return (
    <>
      <div className="g-stage arm-stage">
        <div className="g-panel g-scene arm-scene">
          <Market
            left={swing(s.phase)}
            right={swing(s.phase - s.shift / 2)}
            roll={s.roll}
            glow={s.end === 'low' ? 0 : s.volts / VOUT}
            burst={s.end === 'high'}
            load={s.load}
            vbus={s.vbus}
            mood={s.end !== '' ? 'dead' : good || s.party > 0 ? 'happy' : 'worried'}
          />
        </div>
        <div className="arm-side">
          <Plot
            title="一高一低，才推得动"
            summary={`移相角 ${degrees} 度，输出 ${s.volts.toFixed(1)} 伏，要 ${VOUT} 伏`}
            x={[-0.2, SPAN]}
            y={[0, 4.6]}
            traces={[
              { points: row(squareWave(0.5, s.phase - NOW, SPAN, 0.8), 3), tone: 'main' },
              { points: row(squareWave(0.5, s.phase - s.shift / 2 - NOW, SPAN, 0.8), 1.9), tone: 'main' },
            ]}
          >
            {(px, py) => (
              <>
                {pushes(s.phase, s.shift, lost).map((p) => (
                  <rect key={p.from} className={p.idle ? 'arm-wasted' : 'arm-push'} x={px(p.from)} width={Math.max(0, px(p.to) - px(p.from))} y={p.up ? py(1.35) : py(0.8)} height={py(0) - py(0.55)} />
                ))}
                <path className="arm-now" d={`M${px(NOW)} ${py(4.5)}V${py(0)}`} />
                {([['左手', 3.3], ['右手', 2.2], ['推', 0.65]] as const).map(([text, y]) => (
                  <text key={text} className="arm-row" x={px(-0.2)} y={py(y)}>
                    {text}
                  </text>
                ))}
                <text className="arm-row" x={px(NOW) + 5} y={py(4.02)}>
                  现在
                </text>
              </>
            )}
          </Plot>
          <div className="g-panel arm-meters">
            <Meter label="输出电压" value={s.volts - 24} max={48} text={`${s.volts.toFixed(1)} V`} goal={[VOUT - NEAR - 24, VOUT + NEAR - 24]} goalText="要 48 V" />
            <Meter label={step ? '撑到收摊' : '站稳'} value={progress} max={1} text={`${Math.round(progress * 100)}%`} goalText={`用电 ${Math.round(s.load * 100)}%`} />
          </div>
        </div>
      </div>
      <Dock>
        <Slider label="移相角" hint="两只手错开多少" unit="°" value={degrees} onChange={setDegrees} min={0} max={180} ends={['一起动', '完全相反']} />
      </Dock>
    </>
  )
}

/* —— Round 2: the hands need time to arrive —— */

/** Room to keep on both sides of the time the left hand rests on the rail, s. */
const MARGIN = 12e-9
const LEAVING: Clock = [[0, 1], [1, 1], [10, 0.4], [12, 0.4]]
const LEAST = 0.4
/** The drawing shows this much of the swing over this share of a period. */
const SHOWN = 400e-9
const WIDE = 0.13

type Trouble = 'short' | 'long' | 'edge-short' | 'edge-long' | 'low' | 'high'
const SPARK = '管子两端还有电压就接通，会白白发热。'
const SHOOT = '真机上空档太短，上管还没关严，下管就开了，母线直接短路，当场炸裂。'
const WHY: Record<Trouble, Failure> = {
  short: { title: '左手还没落到底，就锁住了', hint: `客人少了，推左手的电流也小，落得更慢。空档放长一点。${SPARK}${SHOOT}` },
  long: { title: '左手落到底，又弹回去了', hint: `空档太长。推它的电流用完了，电压又升回来。空档缩短一点。${SPARK}但别短到两管同时导通，真机会当场炸裂。` },
  'edge-short': { title: '踩着线过的，没留余量', hint: '客人最少时，左手刚到底就锁住了。本例两边各要留 12 ns，真机要按关断时间、温度和管子的差别来定。空档再放长一点。' },
  'edge-long': { title: '踩着线过的，没留余量', hint: '客人最少时，再晚一点左手就弹回去了。本例两边各要留 12 ns，真机要按温度和管子的差别来定。空档再缩短一点。' },
  low: LOW('输出掉下来时，把移相角加大一点。'),
  high: { ...HIGH, hint: '输出太高。客人一走，输出就往上升，移相角要往回收。真机上，过高的输出会烧坏后面的设备。' },
}
/** How the left hand does with this dead time. */
const judge = (dead: number, amps: number, vbus: number): 'good' | Trouble => {
  const rest = laggingRest(amps, vbus)
  if (!rest || dead < rest.from) return 'short'
  if (dead > rest.to) return 'long'
  return dead < rest.from + MARGIN ? 'edge-short' : dead > rest.to - MARGIN ? 'edge-long' : 'good'
}

/** A hand that drifts during the dead time and is locked at the end of it. */
function drift(phase: number, dead: number, left: (t: number) => number, heat: number): Hand {
  const p = frac(phase)
  const up = p < 0.5
  const t = ((p % 0.5) / WIDE) * SHOWN
  const rest = t < dead ? left(t) : 0
  const late = left(dead)
  const since = (t - dead) / SHOWN
  return { height: up ? 1 - rest : rest, held: t < dead ? null : up ? 'top' : 'bottom', slam: late > 0.04 && since > 0 && since < 0.6 ? Math.min(1, 0.35 + late) * (1 - since) : 0, heat }
}

function TimeTheGap({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [nanos, setNanos] = useKept(kept, 'dead', 60)
  const [degrees, setDegrees] = useState(step ? 134 : 124)
  const [going, setGoing] = useState(false)
  const still = useReducedMotion()
  const dead = nanos * 1e-9
  const vbus = 400
  const s = useSim(live, () => ({ load: step ? 1 : 0.5, volts: VOUT, phase: STILL_AT, roll: 0, passed: -1, run: -1, hold: 0, bad: 0, off: 0, heat: 0, end: '' as '' | Trouble, after: 0, party: 0 }), (s, dt) => {
    // As in round 1: wait for the next step to be on screen.
    if (s.passed === step) return
    if (!still) {
      s.phase = frac(s.phase + dt / 3.4)
      s.roll += dt * 0.9
    }
    if (s.end !== '') {
      s.after += dt
      s.heat = s.end === 'short' || s.end === 'long' ? Math.min(1, s.heat + dt * 1.4) : s.heat
      if (s.after > 1.2) fail(step === 0 && s.end === 'high' ? HIGH : WHY[s.end])
      return
    }
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      if (step === 1) {
        const rest = laggingRest(settle(degrees / 180, LEAST, vbus).lagging, vbus)!
        return win(`你定的空档是 ${nanos} ns。客人最少时，左手只在 ${(rest.from * 1e9).toFixed(0)} 到 ${(rest.to * 1e9).toFixed(0)} ns 之间停在底上。`)
      }
      Object.assign(s, { passed: step, run: -1, hold: 0 })
      return nextStep()
    }
    s.load = ease(s.load, step === 0 ? 0.5 : follow(LEAVING, Math.max(0, s.run)), dt, 0.3)
    const now = settle(degrees / 180, s.load, vbus)
    s.volts = ease(s.volts, now.volts, dt, 0.12)
    const off = s.volts - VOUT
    s.off = Math.abs(off) > FAR ? s.off + dt : 0
    const verdict = judge(dead, now.lagging, vbus)
    s.heat = ease(s.heat, Math.min(0.9, turnOnWatts(laggingLeft(dead, now.lagging, vbus)) / 9), dt, 0.5)
    if (step === 0) {
      if (s.off > 2 && off > 0) s.end = 'high'
      s.hold = verdict === 'good' && Math.abs(off) <= NEAR ? s.hold + dt : 0
      if (s.hold > HOLD) s.party = 0.8
      return
    }
    if (!going) {
      if (s.off > 2 && off > 0) s.end = 'high'
      return
    }
    s.run = Math.max(0, s.run) + dt
    s.bad = verdict === 'short' || verdict === 'long' ? s.bad + dt : 0
    if (s.off > 1) s.end = off > 0 ? 'high' : 'low'
    else if (s.bad > 0.7) s.end = verdict as Trouble
    else if (s.run > endOf(LEAVING)) {
      if (verdict !== 'good') s.end = verdict
      else s.party = 0.9
    }
  })

  const { leading, lagging } = settle(degrees / 180, s.load, vbus)
  const rightLeft = leadingLeft(dead, leading, vbus)
  const leftLeft = laggingLeft(dead, lagging, vbus)
  const rest = laggingRest(lagging, vbus)
  const safe = rest && [(rest.from + MARGIN) * 1e9, Math.min(420, (rest.to - MARGIN) * 1e9)]
  const good = Math.abs(s.volts - VOUT) <= NEAR
  const fine = judge(dead, lagging, vbus) === 'good'
  const curve = (f: (t: number) => number) => Array.from({ length: 81 }, (_, i): [number, number] => [i * 5, f(i * 5e-9)])
  const start = () => step === 1 && setGoing(true)
  const down = (v: number) => (v < 1 ? '落到 0 了' : `还剩 ${v.toFixed(0)} V`)
  return (
    <>
      <div className="g-stage arm-stage is-tight">
        <div className="g-panel g-scene arm-scene">
          <Market
            left={drift(s.phase, dead, (t) => laggingLeft(t, lagging, vbus) / vbus, s.heat)}
            right={drift(s.phase - degrees / 360, dead, (t) => leadingLeft(t, leading, vbus) / vbus, Math.min(0.9, turnOnWatts(rightLeft) / 9))}
            roll={s.roll}
            glow={s.end === 'low' ? 0 : s.volts / VOUT}
            burst={s.end === 'high'}
            load={s.load}
            vbus={vbus}
            mood={s.end !== '' ? 'dead' : fine && good ? 'happy' : 'worried'}
          />
        </div>
        <div className="arm-side">
          <Plot
            title="松手以后，管子两端还剩多少电压"
            summary={`空档 ${nanos} 纳秒，左手${down(leftLeft)}，右手${down(rightLeft)}`}
            x={[0, 400]}
            y={[0, 430]}
            traces={[
              { points: curve((t) => leadingLeft(t, leading, vbus)), tone: 'guide', dashed: true },
              { points: curve((t) => laggingLeft(t, lagging, vbus)), tone: 'main' },
            ]}
          >
            {(px, py) => (
              <>
                {safe && safe[1] > safe[0] ? <rect className="arm-rest" x={px(safe[0])} width={px(safe[1]) - px(safe[0])} y={py(430)} height={py(0) - py(430)} /> : null}
                <path className="arm-now" d={`M${px(nanos)} ${py(400)}V${py(0)}`} />
                <text className="arm-row" x={px(nanos) + (nanos > 280 ? -6 : 6)} y={py(360)} textAnchor={nanos > 280 ? 'end' : 'start'}>
                  锁住
                </text>
                <circle className={`arm-dot${rightLeft < 1 ? ' is-down' : ''}`} cx={px(nanos)} cy={py(rightLeft)} r="6" />
                <circle className={`arm-dot${leftLeft < 1 ? ' is-down' : ''}`} cx={px(nanos)} cy={py(leftLeft)} r="7.5" />
              </>
            )}
          </Plot>
          <div className="g-panel arm-meters">
            <Meter label="输出" value={s.volts - 24} max={48} text={`${s.volts.toFixed(1)} V`} goal={[VOUT - NEAR - 24, VOUT + NEAR - 24]} goalText="要 48 V" />
            <Meter label="左手" value={leftLeft} max={400} text={`${leftLeft.toFixed(0)} V`} goal={[0, 12]} goalText="锁住时还剩" />
            <Meter label="右手" value={rightLeft} max={400} text={`${rightLeft.toFixed(0)} V`} goal={[0, 12]} goalText="锁住时还剩" />
          </div>
        </div>
      </div>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && start()}>
          <div className="g-sliders arm-sliders">
            <Slider compact label="空档" hint="松手以后，等多久再锁" unit="ns" value={nanos} onChange={setNanos} min={40} max={400} step={2} disabled={going} />
            <Slider compact label="移相角" hint="两只手错开多少" unit="°" value={degrees} onChange={setDegrees} min={60} max={180} />
          </div>
          {step === 1 ? (
            <button type="button" className="g-btn" onClick={start} disabled={going}>
              {going ? `还剩 ${Math.round(s.load * 100)}%` : '客人散场'}
            </button>
          ) : null}
        </div>
      </Dock>
    </>
  )
}

const ROUNDS: Round[] = [
  {
    id: 'shift',
    name: '错开双手',
    goals: ['拖动滑块，让夜市的灯亮到 48 V', '用电忽多忽少，守住 48 V', '输入电压往下掉，别让灯灭了'],
    View: FindTheAngle,
    won: {
      title: '夜市的灯一直亮着',
      text: '两只手一高一低，才推得动。错开得越多，推得越久，输出越高。用电越多，每一推的开头就浪费得越多，所以要多错开一点。真机断电以后，母线上往往还有几百伏，别碰。',
      terms: '错开多少，叫“移相角”。每只手举高和放低的时间一直各占一半，频率也没变。',
    },
  },
  {
    id: 'dead-time',
    name: '等手落稳',
    goals: ['调空档：等两只手都落到 0，再锁住', '空档只能定一次，散场时守住 48 V'],
    View: TimeTheGap,
    won: {
      title: '客人散了，还是软软地落下',
      text: '右手推完一把才松开，电流还足，落得快。左手松开时，电流已经变小，落得慢，等久了还会弹回去。客人再少一些，怎么调也落不到 0，只能选最低的那一刻。这时管子会多发热，真机上还可能上下直通，当场炸裂。',
      terms: '左手叫“滞后桥臂”，右手叫“超前桥臂”。落到 0 再接通，就是“零电压开通”。空档叫“死区”，这里从管子关严以后算起，12 ns 的余量也是游戏里的数。真机要另加关断的时间。',
    },
  },
]

export default function ArmsGame({ onComplete }: GameProps) {
  return <Game title="移相全桥" rounds={ROUNDS} onComplete={onComplete} />
}
