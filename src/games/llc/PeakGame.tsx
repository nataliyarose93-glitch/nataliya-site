import { useMemo, useState } from 'react'
import type { GameProps } from '../../levels/types'
import { Dock, Game, type Failure, type Round, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Fence, Hiker } from './art'
import './llc.css'
import { Mountain, NEAR, RANGE, Readings, SOLVED } from './Mountain'
import { blendCurves, neededGain, readCurve, regulate, softEdge, sweep, TANK, TOLERANCE, tryCondition, TURNS, VOUT, type Condition, type Curve, type Tank } from './physics'

const FULL = 1
const IDLE = 0.1
type Pair = { full: Curve; idle: Curve }
const solve = (t: Tank): Pair => ({
  full: sweep(t, FULL, ...SOLVED),
  idle: sweep(t, IDLE, ...SOLVED),
})
const curveAt = ({ full, idle }: Pair, load: number) =>
  load === FULL ? full : load === IDLE ? idle : blendCurves(full, idle, (FULL - load) / (FULL - IDLE))
const between = (a: Condition, b: Condition, k: number): Condition => ({
  vbus: a.vbus + (b.vbus - a.vbus) * k,
  load: a.load + (b.load - a.load) * k,
})
const smooth = (k: number) => {
  const c = Math.max(0, Math.min(1, k))
  return c * c * (3 - 2 * c)
}

const NORMAL: Condition = { vbus: 400, load: FULL }
const NIGHT: Condition = { vbus: 420, load: IDLE }

/** The reading next to the climber, on whichever side has room. */
const beside = (x: number, width: number) =>
  x > width - 105 ? { x: x - 32, textAnchor: 'end' as const } : { x: x + 32, textAnchor: 'start' as const }

type End = '' | 'cliff' | 'low' | 'high' | 'home'

/* —— Round 1: the player is the controller —— */

const HOLD = 1.1
const MORPH = 1.6
/** Bus voltage while the mains is out, in seconds of play. */
const OUTAGE: [number, number][] = [[0, 400], [1.2, 400], [9, 268], [11, 268], [14, 400], [15.2, 400]]
const OUTAGE_ENDS = OUTAGE[OUTAGE.length - 1][0]
const busAt = (t: number) => {
  const i = OUTAGE.findIndex(([at]) => at > t)
  if (i < 0) return OUTAGE[OUTAGE.length - 1][1]
  if (i === 0) return OUTAGE[0][1]
  const [t0, v0] = OUTAGE[i - 1]
  const [t1, v1] = OUTAGE[i]
  return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)
}
/** Where a step starts: the world before it, the world it turns into, and the slider. */
const WORLDS: { from: Condition; to: Condition; f: number }[] = [
  { from: NORMAL, to: NORMAL, f: 170e3 },
  { from: NORMAL, to: NIGHT, f: 109e3 },
  { from: NIGHT, to: NORMAL, f: 130e3 },
]
/** During the outage the servers forgive this many volts, for this long. */
const FORGIVE = { volts: 3.5, seconds: 1.3 }
const TOO_HIGH = 57

const WHY: Record<'cliff' | 'low' | 'high', Failure> = {
  cliff: { title: '翻过山顶，开关管烧了', hint: '过了山顶，管子两端还有高压就接通了。真机上，这一下会炸管。频率别降过头。' },
  low: { title: '服务器断电了', hint: '输出太低。输入在掉，要早一点把频率往下调。' },
  high: { title: '输出太高，保护关机', hint: '山变高的时候，把频率往上调，退回绿线。' },
}

function ClimbByHand({ step, nextStep, win, fail, live }: RoundProps) {
  const [f, setF] = useState(WORLDS[step].f)
  const still = useReducedMotion()
  const pair = useMemo(() => solve(TANK), [])

  const s = useSim(
    live,
    () => ({ f, world: WORLDS[step].from, t: 0, out: -1, hold: 0, bad: 0, over: 0, edge: 0, stride: 0, party: 0, low: f, high: 0, end: '' as End, after: 0 }),
    (s, dt) => {
      if (s.end !== '') {
        s.after += dt
        if (s.after > 1.3 && s.end !== 'home') fail(WHY[s.end])
        return
      }
      if (s.party > 0) {
        s.party -= dt
        if (s.party > 0) return
        if (step === WORLDS.length - 1)
          return win(`你的频率从 ${(s.high / 1e3).toFixed(0)} kHz 一路降到 ${(s.low / 1e3).toFixed(0)} kHz，又走了回来。`)
        Object.assign(s, { t: 0, out: -1, hold: 0, bad: 0 })
        return nextStep()
      }
      const before = s.f
      s.f = ease(s.f, f, dt, 0.09)
      s.stride += still ? 0 : Math.abs(Math.log(s.f / before)) * 60
      s.t += dt
      const { from, to } = WORLDS[step]
      s.world = between(from, to, smooth(s.t / MORPH))
      const outage = step === WORLDS.length - 1
      if (outage && s.out >= 0) {
        s.out += dt
        s.world = { vbus: busAt(s.out), load: FULL }
      }
      const curve = curveAt(pair, s.world.load)
      const volts = (readCurve(curve, s.f).gain * s.world.vbus) / TURNS
      const near = Math.abs(volts - VOUT) <= NEAR

      s.edge = s.f < softEdge(TANK, curve, s.world.vbus) ? s.edge + dt : 0
      if (s.edge > 0.16) s.end = 'cliff'
      s.over = volts > TOO_HIGH ? s.over + dt : 0
      if (s.over > 0.7) s.end = 'high'

      if (outage) {
        // The mains waits until the player stands on the line once.
        if (s.out < 0) {
          s.hold = near && s.t > MORPH ? s.hold + dt : 0
          if (s.hold > 0.5) Object.assign(s, { out: 0, low: s.f, high: s.f })
          return
        }
        s.low = Math.min(s.low, s.f)
        s.high = Math.max(s.high, s.f)
        s.bad = Math.abs(volts - VOUT) > FORGIVE.volts ? s.bad + dt : 0
        if (s.bad > FORGIVE.seconds) s.end = volts < VOUT ? 'low' : 'high'
        if (s.out >= OUTAGE_ENDS) s.party = 0.9
        return
      }
      s.hold = near && s.t > MORPH * 0.8 ? s.hold + dt : 0
      if (s.hold >= HOLD) s.party = 0.9
    },
  )

  const curve = curveAt(pair, s.world.load)
  const state = readCurve(curve, s.f)
  const volts = (state.gain * s.world.vbus) / TURNS
  const good = Math.abs(volts - VOUT) <= NEAR
  const joy = s.party > 0
  const fell = s.end === 'cliff'
  const progress = joy ? 1 : s.out >= 0 ? s.out / OUTAGE_ENDS : step === WORLDS.length - 1 ? 0 : Math.min(1, s.hold / HOLD)
  const falling = s.out > 1.2 && s.out < 9
  return (
    <>
      <div className="g-stage peak-stage">
        <Mountain
          title={s.out < 0 ? '山的高度，就是输出电压' : falling ? '停电了！输入在往下掉' : s.out < 11 ? '撑住，别翻过山顶' : '来电了，往回走'}
          summary={`频率 ${(s.f / 1e3).toFixed(0)} 千赫，输出 ${volts.toFixed(1)} 伏，要 ${VOUT} 伏，输入 ${s.world.vbus.toFixed(0)} 伏`}
          curve={curve}
          world={s.world}
          good={good}
        >
          {({ px, py, ground, width, height }) => {
            const y = Math.max(64, ground(s.f))
            const drop = fell ? s.after ** 2 * 130 : 0
            const edge = px(Math.max(RANGE[0], softEdge(TANK, curve, s.world.vbus)))
            return (
              <>
                {edge > px(RANGE[0]) + 24 ? (
                  <text className="peak-note is-warn" x="8" y={height - 12}>
                    会烧管子
                  </text>
                ) : null}
                <Hiker
                  x={px(s.f) - drop * 0.5}
                  y={Math.min(height - 8, y + drop)}
                  mood={s.end !== '' ? 'dead' : joy || good ? 'happy' : 'worried'}
                  heat={fell ? 1 : 0}
                  stride={s.stride}
                  turn={fell ? -Math.min(100, s.after * 170) : 0}
                />
                <text className={`peak-note peak-volts ${good ? 'is-ok' : 'is-warn'}`} {...beside(px(s.f), width)} y={Math.min(height - 40, y - 26)}>
                  {volts.toFixed(1)} V
                </text>
                <rect x="10" y={py(VOUT - NEAR) + 6} width="110" height="8" rx="4" fill="var(--g-surface)" />
                <rect x="10" y={py(VOUT - NEAR) + 6} width={110 * progress} height="8" rx="4" fill="var(--g-ok-fill)" />
              </>
            )
          }}
        </Mountain>
        <Readings state={state} world={s.world} />
      </div>
      <Dock>
        <Slider
          label="开关频率"
          hint="往左更慢，往右更快"
          unit="kHz"
          value={f}
          onChange={setF}
          min={RANGE[0]}
          max={RANGE[1]}
          log
          format={(v) => (v / 1e3).toFixed(0)}
        />
      </Dock>
    </>
  )
}

/* —— Round 2: a controller walks, the player picks the capacitor —— */

/** The controller chip may only use these frequencies. */
const FENCES = { fMin: 75e3, fMax: 150e3, amps: Infinity }
const TRIPS: { name: string; at: Condition }[][] = [
  [
    { name: '深夜', at: NIGHT },
    { name: '停电', at: { vbus: 340, load: FULL } },
  ],
  [
    { name: '深夜', at: NIGHT },
    { name: '停电更久', at: { vbus: 300, load: FULL } },
  ],
]
const LEG = { walk: 1.7, rest: 0.6 }

function PickTheCapacitor({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [farads, setFarads] = useKept(kept, 'farads', 220e-9)
  const [going, setGoing] = useState(false)
  const still = useReducedMotion()
  const tank = useMemo((): Tank => ({ ...TANK, cr: farads }), [farads])
  const pair = useMemo(() => solve(tank), [tank])
  const trip = TRIPS[step]
  const stops = [NORMAL, ...trip.map((leg) => leg.at)]
  const outcomes = useMemo(
    () => [NORMAL, ...trip.map((leg) => leg.at)].map((c) => tryCondition(tank, c, curveAt(pair, c.load), FENCES)),
    [tank, pair, trip],
  )

  /** Where the controller goes, stopped by the fences. */
  const steer = (world: Condition) => {
    const wanted = regulate(curveAt(pair, world.load), neededGain(world.vbus))
    const tooHigh = readCurve(curveAt(pair, world.load), FENCES.fMax).gain > neededGain(world.vbus)
    return tooHigh ? FENCES.fMax : Math.max(FENCES.fMin, wanted ?? FENCES.fMin)
  }

  const s = useSim(live, () => ({ leg: 0, t: 0, world: NORMAL, f: 0, stride: 0, end: '' as End, after: 0 }), (s, dt) => {
    if (s.end !== '') {
      s.after += dt
      if (s.after < 1.1) return
      if (s.end === 'high')
        return fail({ title: '撞上右边的栅栏', hint: '芯片没法更快了，输出降不下来。换大一点的电容，整座山往左挪。' })
      if (s.end !== 'home')
        return fail({ title: '撞上左边的栅栏', hint: '芯片没法更慢了，输出撑不住，服务器断电。换小一点的电容，整座山往右挪。' })
      if (step === TRIPS.length - 1) {
        const all = outcomes.map((o) => o.f / 1e3)
        return win(`你选的 ${(farads * 1e9).toFixed(0)} nF，频率只在 ${Math.min(...all).toFixed(0)} 到 ${Math.max(...all).toFixed(0)} kHz 之间走。`)
      }
      Object.assign(s, { leg: 0, t: 0, world: NORMAL, end: '', after: 0 })
      setGoing(false)
      return nextStep()
    }
    if (going) {
      s.t += dt
      const from = stops[s.leg]
      const to = stops[Math.min(stops.length - 1, s.leg + 1)]
      s.world = between(from, to, smooth(s.t / LEG.walk))
      if (s.t > LEG.walk + LEG.rest) {
        const { vout, faults } = outcomes[s.leg + 1]
        if (vout > VOUT + TOLERANCE) s.end = 'high'
        else if (faults.length) s.end = 'low'
        else if (s.leg === stops.length - 2) s.end = 'home'
        else Object.assign(s, { leg: s.leg + 1, t: 0 })
      }
    }
    const target = steer(s.world)
    const before = s.f || target
    s.f = s.f ? ease(s.f, target, dt, 0.08) : target
    s.stride += still ? 0 : Math.abs(Math.log(s.f / before)) * 60
  })

  const f = s.f || steer(NORMAL)
  const curve = curveAt(pair, s.world.load)
  const state = readCurve(curve, f)
  const volts = (state.gain * s.world.vbus) / TURNS
  const good = Math.abs(volts - VOUT) <= NEAR
  const preview = step === 0 && !going
  const start = () => setGoing(true)
  return (
    <>
      <div className="g-stage peak-stage">
        <Mountain
          title={going ? (s.leg < trip.length ? trip[s.leg].name : '') : '芯片自己会找频率，但出不了栅栏'}
          summary={`电容 ${(farads * 1e9).toFixed(0)} 纳法，频率 ${(f / 1e3).toFixed(0)} 千赫，输出 ${volts.toFixed(1)} 伏`}
          curve={curve}
          tank={tank}
          world={s.world}
          good={good}
        >
          {({ px, py, ground, width, height }) => {
            const left = px(FENCES.fMin)
            const right = px(FENCES.fMax)
            const y = Math.max(64, ground(f))
            return (
              <>
                <rect className="peak-out" x="0" width={left} y="0" height={height} />
                <rect className="peak-out" x={right} width={width - right} y="0" height={height} />
                <text className="peak-note" x={left + 8} y={height - 12}>75 kHz</text>
                <text className="peak-note" x={right - 8} y={height - 12} textAnchor="end">150 kHz</text>
                <Fence x={left} y={Math.min(height - 24, Math.max(84, ground(FENCES.fMin)))} hit={s.end === 'low'} />
                <Fence x={right} y={Math.min(height - 24, Math.max(84, ground(FENCES.fMax)))} hit={s.end === 'high'} />
                {preview
                  ? trip.map(({ name, at }) => {
                      const wanted = regulate(curveAt(pair, at.load), neededGain(at.vbus))
                      const to = Math.max(RANGE[0], Math.min(RANGE[1], wanted ?? RANGE[1]))
                      const bad = to < FENCES.fMin || to > FENCES.fMax
                      return (
                        <g key={name}>
                          <circle className={`peak-dot${bad ? ' is-bad' : ''}`} cx={px(to)} cy={py(VOUT)} r="8" />
                          <text className={`peak-note ${bad ? 'is-warn' : 'is-ok'}`} x={px(to)} y={py(VOUT) + 28} textAnchor="middle">
                            {name}
                          </text>
                        </g>
                      )
                    })
                  : null}
                <Hiker
                  x={px(f)}
                  y={y}
                  mood={s.end === 'low' || s.end === 'high' ? 'dead' : s.end === 'home' ? 'happy' : good ? 'happy' : 'worried'}
                  heat={0}
                  stride={s.stride}
                />
                {going ? (
                  <text className={`peak-note peak-volts ${good ? 'is-ok' : 'is-warn'}`} {...beside(px(f), width)} y={y - 26}>
                    {volts.toFixed(1)} V
                  </text>
                ) : null}
              </>
            )
          }}
        </Mountain>
        <Readings state={state} world={s.world} tank={tank} />
      </div>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && start()}>
          <Slider
            label="谐振电容"
            hint="它一变，整座山跟着挪"
            unit="nF"
            value={farads}
            onChange={setFarads}
            min={33e-9}
            max={330e-9}
            log
            disabled={going}
            format={(v) => (v * 1e9).toFixed(0)}
          />
          <button type="button" className="g-btn" onClick={start} disabled={going}>
            出发
          </button>
        </div>
      </Dock>
    </>
  )
}

const ROUNDS: Round[] = [
  {
    id: 'frequency',
    name: '爬山',
    goals: ['拖动滑块，站到 48 V 的绿线上', '夜里没人用，山变高了，重新站稳', '停电了！跟着绿线走，别翻过山顶'],
    View: ClimbByHand,
    won: {
      title: '停电了，服务器没掉线',
      text: '频率降一点，输出就升一点。山顶这一侧，开关两端的电压先降到 0 再接通，几乎不发热。翻过山顶，这个好处就没了。',
      terms: '先降到 0 再接通，叫“零电压开通”，是软开关的一种。',
    },
  },
  {
    id: 'capacitor',
    name: '搬山',
    goals: ['换一颗电容，让两个圆点都在栅栏里', '停电更久，这次没有圆点提示'],
    View: PickTheCapacitor,
    won: {
      title: '山搬对了地方',
      text: '电容越大，整座山越往左，频率越低。选对了，最好和最差的情况都落在芯片够得着的频率里。',
      terms: '线圈和电容一起定下山的位置，这个频率叫“谐振频率”。',
    },
  },
]

export default function PeakGame({ onComplete }: GameProps) {
  return <Game title="软开关与 LLC" rounds={ROUNDS} onComplete={onComplete} />
}
