import { useRef, useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { CoreTrace, Gadget, Gate, Scene, Strip, type Sample } from './art'
import { layout, type Layout } from './layout'
import { BUS, FULL_AMPS, steady, type Steady } from './physics'

/** The switch is rated for this, and the red line keeps a fifth of it in reserve. */
const RATING = 800
const BREAKS = 0.8 * RATING
const RATED = 12
const SLACK = 1.3
const BURNT = 15.5
const ASLEEP = 8.5
/** Bus voltage over time, once the output has been right for a moment. */
const STORM: [number, number][] = [[0, 400], [1, 400], [4, 335], [5.5, 335], [9, 420], [10.5, 420], [14.5, 320], [16, 320]]
const JOBS = [
  { watts: 24, last: 4 },
  { watts: 36, last: 16 },
]
function busAt(t: number) {
  const i = STORM.findIndex(([at]) => at > t)
  if (i < 0) return STORM[STORM.length - 1][1]
  if (i === 0) return BUS
  const [t0, v0] = STORM[i - 1]
  const [t1, v1] = STORM[i]
  return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)
}

const WHY = {
  pierced: { title: '余量用光，开关管击穿了', hint: '右边圈数越少，输出顶回来的电压越高，加上母线就越过 640 V 的红线。管子额定 800 V，余量用掉以后，再遇上雷击或更高的尖峰，就会击穿。多绕几圈。真的击穿时，管子会炸，碎片会伤人。' },
  full: { title: '电流太大，磁芯存满了', hint: '右边圈数太多，每次只能接通一小会儿，电流就得冲得很高。少绕几圈。真的管子会当场炸裂。' },
  burnt: { title: '小控烧了', hint: '输出太高。母线升高，或者圈数变多，接通时间都要缩短。' },
  asleep: { title: '小控断电了', hint: '输出太低。母线往下掉的时候，接通时间要加长。' },
}

/** Round 3: the ratio is fixed before power-up, the duty follows the bus while it moves. */
export function RideTheStorm({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [turns, setTurns] = useKept(kept, 'turns', 3)
  const [duty, setDuty] = useKept(kept, 'duty', 37)
  const [going, setGoing] = useState(false)
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const dock = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()
  const job = JOBS[step]
  const stormy = step === 1
  const at = (bus: number) => steady(turns, duty / 100, RATED ** 2 / job.watts, bus)

  const s = useSim(
    live,
    () => ({ bus: BUS, now: at(BUS), volts: at(BUS).volts, t: -1, held: 0, high: 0, low: 0, phase: 0, time: 0, party: 0, top: 0, end: '' as '' | keyof typeof WHY, after: 0 }),
    (s, dt) => {
      if (!still) {
        s.time += dt
        s.phase += dt * 0.55
      }
      if (s.end !== '') {
        s.after += dt
        if (s.after > 0.9) fail(WHY[s.end])
        return
      }
      if (s.party > 0) {
        s.party -= dt
        if (s.party > 0) return
        if (stormy) return win(`你的方案：右边 ${turns} 圈，开关最多扛过 ${s.top.toFixed(0)} V。管子额定 ${RATING} V，还留着 ${Math.floor(100 * (1 - s.top / RATING))}% 的余量。`)
        Object.assign(s, { t: -1, held: 0, top: 0 })
        setGoing(false)
        return nextStep()
      }
      // Before power-up the forecast shows how far the bus will swing.
      if (going) {
        if (s.t >= 0) s.t += dt
        s.bus = stormy ? busAt(Math.max(0, s.t)) : BUS
      } else s.bus = stormy ? 370 + 50 * Math.sin(s.time * 1.3) : BUS
      s.now = at(s.bus)
      s.volts = ease(s.volts, s.now.volts, dt, going ? 0.16 : 0.06)
      if (!going) return
      s.top = Math.max(s.top, s.now.stress)
      if (s.now.stress > BREAKS) s.end = 'pierced'
      else if (s.now.peak > FULL_AMPS) s.end = 'full'
      s.high = s.volts > BURNT ? s.high + dt : 0
      s.low = s.volts < ASLEEP ? s.low + dt : 0
      if (s.high > 0.35) s.end = 'burnt'
      if (s.low > 0.6) s.end = 'asleep'
      if (Math.abs(s.volts - RATED) <= SLACK) {
        if (s.t < 0) s.t = 0
        s.held += dt
      }
      if (s.held >= job.last) s.party = 1
    },
  )

  const L = layout(width, height)
  const { now } = s
  const y = (a: number) => L.strip.bottom - (a / (FULL_AMPS * 1.45)) * (L.strip.bottom - L.scene)
  const periods = L.small ? 4 : 7
  const samples: Sample[] = []
  const share = duty / 100
  for (let k = Math.floor(s.phase); k < s.phase + periods + 1; k++) {
    // An empty core stays empty until the next push.
    const off = now.valley > 0 ? 1 : Math.min(1, share + (share * s.bus) / now.reflected)
    samples.push({ t: k, amps: now.valley, on: true }, { t: k + share, amps: now.peak, on: true }, { t: k + off, amps: now.valley, on: false })
    if (off < 1) samples.push({ t: k + 1, amps: 0, on: false })
  }
  const x = (t: number) => ((t - s.phase) / periods) * width
  const good = Math.abs(s.volts - RATED) <= SLACK
  const joy = s.party > 0
  const beat = s.phase % 1
  const on = beat < share
  const breath = on ? beat / share : 1 - (beat - share) / (1 - share)
  const start = () => {
    setGoing(true)
    // The turns lock now, so a keyboard player goes on with the duty.
    dock.current?.querySelectorAll<HTMLInputElement>('input')[1]?.focus({ preventScroll: true })
  }
  return (
    <>
      <Stage wide>
        <div className="g-scope puff-scene" ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-volts={s.volts.toFixed(2)} data-bus={s.bus.toFixed(0)} data-end={s.end}
              aria-label={`母线 ${s.bus.toFixed(0)} 伏，输出 ${s.volts.toFixed(1)} 伏，开关扛着 ${now.stress.toFixed(0)} 伏，最多 ${BREAKS} 伏，电流最高 ${now.peak.toFixed(2)} 安，最多 ${FULL_AMPS} 安`}>
              <Scene L={L} amps={now.valley + (Math.min(FULL_AMPS, now.peak) - now.valley) * breath} on={on} turns={turns} time={s.time} burst={s.end === 'full'}
                mood={now.peak > FULL_AMPS * 0.94 ? 'worried' : 'happy'} left={<Stack L={L} now={now} bus={s.bus} on={on} dead={s.end === 'pierced' || s.end === 'full'} />}>
                <Gadget L={L} kind="driver" volts={s.volts} max={18} band={[RATED - SLACK, RATED + SLACK]}
                  mood={s.end === 'burnt' ? 'dead' : s.end === 'asleep' || s.volts < ASLEEP ? 'sleepy' : good ? 'happy' : 'worried'} />
              </Scene>
              <Strip L={L} max={`最高 ${now.peak.toFixed(2)} A，不能过 ${FULL_AMPS} A`} y={y}>
                <CoreTrace samples={samples} x={x} y={y} base={L.strip.bottom} />
              </Strip>
              {going ? (
                <g>
                  <rect x={width / 2 - 60} y={30} width="120" height="8" rx="4" fill="var(--g-surface)" />
                  <rect x={width / 2 - 60} y={30} width={120 * (joy ? 1 : Math.min(1, s.held / job.last))} height="8" rx="4" fill="var(--g-ok-fill)" />
                </g>
              ) : null}
            </svg>
          ) : null}
          <span className="g-plot-title puff-title-mid">
            {joy ? '稳住了！' : going ? (good ? `母线 ${s.bus.toFixed(0)} V，保持住` : `要 ${RATED} V，调接通时间`) : stormy ? '母线会这样晃，用电也更多' : good ? '开关头上，扛着这么多伏' : `再把输出调回 ${RATED} V`}
          </span>
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row" ref={dock} onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && !going && start()}>
          <div className="g-sliders">
            <Slider compact label="右边绕几圈" hint="通电以后不能改" unit="圈" value={turns} onChange={setTurns} min={2} max={16} disabled={going} />
            <Slider compact label="接通时间占比" hint="通电以后也能调" unit="%" value={duty} onChange={setDuty} min={8} max={48} step={0.5} format={(v) => v.toFixed(1)} />
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going}>通电</button>
        </div>
      </Dock>
    </>
  )
}

/** What the switch carries while it is open: bus, output times ratio, spike. */
function Stack({ L, now, bus, on, dead }: { L: Layout; now: Steady; bus: number; on: boolean; dead: boolean }) {
  const w = L.small ? 74 : 104
  const x = L.small ? 6 : 34
  const floor = L.ground - 33
  const px = (v: number) => (v * (floor - (L.small ? 44 : 48))) / 700
  const parts = [
    { key: 'bus', volts: bus, text: `母线 ${bus.toFixed(0)}` },
    { key: 'back', volts: now.reflected, text: `顶回来 ${now.reflected.toFixed(0)}` },
    { key: 'spike', volts: now.stress - bus - now.reflected, text: '' },
  ]
  let top = floor
  const over = now.stress > BREAKS
  return (
    <g>
      {parts.map((p) => {
        top -= px(p.volts)
        return (
          <g key={p.key}>
            <rect className={`puff-load is-${p.key}`} x={x} y={top} width={w} height={px(p.volts)} rx="3" />
            {px(p.volts) > 13 ? <text className={`puff-load-text is-${p.key}`} x={x + w / 2} y={top + px(p.volts) / 2 + 4} textAnchor="middle">{p.text}</text> : null}
          </g>
        )
      })}
      <path d={`M0 ${floor - px(BREAKS)}H${x + w + 10}`} stroke="#d92d20" strokeWidth="3" strokeDasharray="7 4" />
      <text className={`puff-note${over ? ' is-warn' : ''}`} x={x + w + 13} y={floor - px(BREAKS) + 5}>{L.small ? `${BREAKS} V` : `最多 ${BREAKS} V`}</text>
      <text className={`puff-note is-big${over ? ' is-warn' : ''}`} x={x + w + 7} y={Math.max(floor - px(BREAKS) + 26, top + 16)}>{now.stress.toFixed(0)} V</text>
      <Gate x={x + w / 2} y={L.ground - 16} on={on && !dead} dead={dead} mood={over ? 'worried' : 'happy'} />
    </g>
  )
}
