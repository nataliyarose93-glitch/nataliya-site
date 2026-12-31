import { useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { useHold } from '../kit/useHold'
import { CoreTrace, Gadget, Scene, Strip, type Sample } from './art'
import { layout } from './layout'
import { FULL_AMPS, PRIMARY_TURNS, pump } from './physics'

/** Real seconds in the coil per second of play. */
const SLOW = 7.4e-6
const TURNS = 4
const BAND: [number, number] = [9, 15]
const ASLEEP = 7.5
const BURNT = 16
/** What the chip draws, and how long it has to stay awake. */
const JOBS = [
  { amps: 0, last: 0 },
  { amps: 1.2, last: 13 },
  { amps: 2, last: 15 },
]
const WINDOW = 7

/** A press that starts above this has a head start, and that is what fills the core. */
const LEFT_OVER = FULL_AMPS * 0.15

const WHY = {
  full: { title: '存满了，开关管炸了', hint: '按得太久，磁芯再也存不下，电流猛冲上去。真的 400 V 电路里，管子会当场炸裂。早点松手。' },
  halfway: { title: '存满了，开关管炸了', hint: '上次还没放完，这次从半路开始爬，更快就满了。等电流回到 0 再按，或者这次按短一点。真的 400 V 电路里，管子会当场炸裂。' },
  burnt: { title: '小控烧了', hint: '一下子送得太多，电压太高。绿色还满的时候，先等一等，或者按短一点。' },
  asleep: { title: '小控断电了', hint: '用得比送得快。按得勤一点，或者每次多存一点再松手。' },
}

/** Round 1: hold to store, let go to release. The player is the switch. */
export function PumpByHand({ step, nextStep, win, fail, live, misses }: RoundProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const { down, release, press, button } = useHold(live)
  const still = useReducedMotion()
  const job = JOBS[step]
  const pace = Math.max(0.7, 1 - misses * 0.1)

  const s = useSim(
    live,
    () => ({ t: 0, amps: 0, volts: step === 0 ? 0 : 12, samples: [] as Sample[], begun: false, held: 0, party: 0, pushes: 0, from: 0, was: false, time: 0, end: '' as '' | keyof typeof WHY, after: 0 }),
    (s, dt) => {
      if (!still) s.time += dt
      if (s.end !== '') {
        s.after += dt
        if (s.after > 0.9) fail(WHY[s.end])
        return
      }
      if (s.party > 0) {
        s.party -= dt
        if (s.party > 0) return
        if (step === JOBS.length - 1) return win(`这一轮你按了 ${s.pushes} 下。真的反激电源，每秒要按几万下。`)
        // A step starts from a fair level, or one more helping could already be too much.
        Object.assign(s, { begun: false, held: 0, was: false, amps: 0, volts: Math.min(12, s.volts) })
        release()
        return nextStep()
      }
      if (down && !s.was) {
        s.pushes += 1
        s.from = s.amps
        s.begun = true
      }
      s.was = down
      if (!s.begun) return
      const d = dt * pace
      const parts = 12
      for (let i = 0; i < parts; i++) {
        const next = pump(s, down, PRIMARY_TURNS / TURNS, step === 2 && s.held < 3 ? JOBS[1].amps : job.amps, (d * SLOW) / parts)
        s.amps = next.amps
        s.volts = next.volts
      }
      s.t += d
      s.held += d
      s.samples.push({ t: s.t, amps: s.amps, on: down })
      while (s.samples[0].t < s.t - WINDOW) s.samples.shift()
      if (s.amps > FULL_AMPS) s.end = s.from > LEFT_OVER ? 'halfway' : 'full'
      else if (s.volts > BURNT) s.end = 'burnt'
      else if (step > 0 && s.volts < ASLEEP) s.end = 'asleep'
      else if (step === 0 ? !down && s.amps === 0 && s.volts >= BAND[0] : s.held >= job.last) s.party = 1
    },
  )

  const L = layout(width, height)
  const joy = s.party > 0
  const on = down && s.end === '' && !joy
  const giving = !on && s.amps > 0
  const perSecond = (width - 20) / (WINDOW + 0.6)
  const x = (t: number) => 10 + (t - Math.max(0, s.t - WINDOW)) * perSecond
  const y = (a: number) => L.strip.bottom - (a / (FULL_AMPS * 1.28)) * (L.strip.bottom - L.scene)
  const near = s.amps > FULL_AMPS * 0.85
  const tip =
    step === 0 && s.begun && !down && s.amps === 0 && !joy
      ? '还不够，再送一次'
      : on ? '正在存：对岸什么也没收到' : giving ? '正在放：全送到对岸' : '按住存能，松手放能'
  return (
    <>
      <Stage wide>
        <div className="g-scope puff-scene is-hold" ref={ref} onPointerDown={press} onContextMenu={(e) => e.preventDefault()}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-amps={s.amps.toFixed(3)} data-volts={s.volts.toFixed(2)} data-end={s.end} aria-label={`磁芯里的电流 ${s.amps.toFixed(2)} 安，对岸的电压 ${s.volts.toFixed(1)} 伏，要在 ${BAND[0]} 到 ${BAND[1]} 伏之间`}>
              <Scene L={L} amps={s.amps} on={on} turns={TURNS} time={s.time} burst={s.end === 'full' || s.end === 'halfway'} mood={near ? 'worried' : 'happy'}>
                <Gadget L={L} kind="driver" volts={s.volts} max={18} band={BAND}
                  mood={s.end === 'burnt' ? 'dead' : s.end === 'asleep' || s.volts < ASLEEP ? 'sleepy' : s.volts < BAND[0] || s.volts > BAND[1] ? 'worried' : 'happy'} />
              </Scene>
              {step === 0 ? <text className="puff-note is-quiet" x={width / 2} y={48} textAnchor="middle">两岸没有电线相连</text> : null}
              <Strip L={L} max="再高就存满了" y={y}>
                <CoreTrace samples={s.samples} x={x} y={y} base={L.strip.bottom} />
                {s.samples.length === 0 ? <text className="puff-note is-quiet" x={12} y={L.strip.bottom - 12}>磁芯里的电流，会画在这里</text> : null}
              </Strip>
              {job.last > 0 ? (
                <g>
                  <rect x={width / 2 - 70} y={30} width="140" height="8" rx="4" fill="var(--g-surface)" />
                  <rect x={width / 2 - 70} y={30} width={140 * (joy ? 1 : Math.min(1, s.held / job.last))} height="8" rx="4" fill="var(--g-ok-fill)" />
                </g>
              ) : null}
            </svg>
          ) : null}
          <span className="g-plot-title">{joy ? '醒着呢！' : tip}</span>
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row">
          <button ref={button} type="button" data-main-control className={`g-btn puff-hold${on ? ' is-down' : ''}`} onPointerDown={press} onContextMenu={(e) => e.preventDefault()}>
            {on ? '存能中…松手就放' : '按住，存能'}
          </button>
        </div>
      </Dock>
    </>
  )
}
