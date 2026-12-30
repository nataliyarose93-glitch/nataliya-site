import { useState, type CSSProperties } from 'react'
import { outputVolts, rippleVolts, switchingLoss } from '../how-smps-works/physics'
import { Dock, Stage, type Failure, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Slider } from '../kit/Slider'
import { Drone } from './art'
import { CHIP_THERMAL, showRipple } from './chip'

/** The flight computer wants this, give or take a little. */
const RATED = 5
const SLACK = 0.25
const ROOM = 35
const HOT = 65
/** A coil for the same current holds energy in step with its inductance, and energy costs copper and core. */
const GRAMS_PER_HENRY = 0.4e6

type Job = { battery: number; ripple: number; henries: number }
const LIGHT: Job[] = [
  { battery: 12, ripple: 0.01, henries: 10e-6 },
  { battery: 12, ripple: 0.006, henries: 5.6e-6 },
]
const BATTERY: Job[] = [
  { battery: 8, ripple: 0.008, henries: 10e-6 },
  { battery: 16, ripple: 0.008, henries: 10e-6 },
]

type Trouble = 'high' | 'low' | 'heavy' | 'noisy' | 'hot'
const WHY: Record<Trouble, Failure> = {
  high: { title: '飞控烧了', hint: '电压太高。电池电压变了，接通时间占比也要跟着改。' },
  low: { title: '飞控没醒', hint: '电压太低。电池电压变了，接通时间占比也要跟着改。' },
  heavy: { title: '太重，掉下来了', hint: '线圈太沉。电感量小一点，线圈就轻一点。' },
  noisy: { title: '电压一抖，飞控乱了', hint: '线圈小了，起伏就大。开关得再快一点，把起伏压回去。' },
  hot: { title: '开关管过热，掉下来了', hint: '每开关一次都会发一点热。慢一点，或者让线圈大一点。' },
}

const DRONE_FLIGHT = 2.4

function DroneJob({ step, nextStep, win, fail, live, kept, jobs, withDuty }: RoundProps & { jobs: Job[]; withDuty: boolean }) {
  const [duty, setDuty] = useKept(kept, 'duty', 42)
  const [f, setF] = useKept(kept, 'f', withDuty ? 800e3 : 250e3)
  const [henries, setHenries] = useKept(kept, 'henries', withDuty ? 8.2e-6 : 22e-6)
  const [going, setGoing] = useState(false)
  const still = useReducedMotion()
  const job = jobs[step]

  const share = withDuty ? duty / 100 : RATED / job.battery
  const volts = outputVolts(job.battery, share)
  const ripple = rippleVolts(job.battery, share, f, henries)
  const target = ROOM + CHIP_THERMAL * switchingLoss(job.battery, share, f, henries)
  const trouble: Trouble | undefined =
    volts > RATED + SLACK ? 'high'
    : volts < RATED - SLACK ? 'low'
    : henries > job.henries * 1.001 ? 'heavy'
    : ripple > job.ripple ? 'noisy'
    : target > HOT ? 'hot'
    : undefined

  const s = useSim(live, () => ({ time: 0, temp: ROOM, t: 0, lift: 0, fall: 0 }), (s, dt) => {
    if (!still) s.time += dt
    s.temp = ease(s.temp, target, dt, 0.3)
    if (!going) return
    s.t += dt
    // Each trouble strikes at its own height, so the flight tells them apart before the card does.
    const stop = trouble && { high: 0, low: 0, heavy: 0.12, noisy: 0.5, hot: 0.8 }[trouble]
    if (stop === undefined || (s.lift < stop && s.fall === 0)) s.lift = Math.min(1, s.lift + dt / (DRONE_FLIGHT * 0.7))
    else {
      s.fall += dt
      if (s.fall > 0.45) s.lift = Math.max(0, s.lift - dt * 2.6)
      if (s.fall > 1.1) return fail(WHY[trouble!])
    }
    if (trouble || s.t < DRONE_FLIGHT) return
    if (step === jobs.length - 1)
      return win(`你的方案：${(henries * 1e6).toFixed(1)} µH，每秒开关 ${Math.round(f / 1e4)} 万次。`)
    Object.assign(s, { t: 0, lift: 0, fall: 0 })
    setGoing(false)
    nextStep()
  })

  const failing = s.fall > 0
  const shake = still ? 0 : Math.min(1, Math.max(0, ripple / job.ripple - 1)) * (going ? 9 : 2.5) * Math.sin(s.time * 47)
  const grams = henries * GRAMS_PER_HENRY
  return (
    <>
      <Stage>
        <div className={withDuty ? 'g-panel g-scene drone-scene is-tight' : 'g-panel g-scene drone-scene'}>
          <Drone
            lift={s.lift}
            shake={shake}
            spin={still ? 0 : s.time}
            flying={going && !failing}
            celsius={s.temp}
            coil={Math.cbrt(henries * 1e6)}
            mood={failing ? 'dead' : going && s.lift >= 1 ? 'happy' : trouble ? 'worried' : 'happy'}
            smoke={failing && (trouble === 'hot' || trouble === 'high')}
            done={!trouble && s.lift >= 1}
          />
        </div>
        <div className="g-panel drone-bench" style={{ '--n': withDuty ? 4 : 3 } as CSSProperties}>
          {withDuty ? (
            <Meter
              label="给飞控的电压"
              value={volts}
              max={10}
              text={`${volts.toFixed(1)} V`}
              goal={[RATED - SLACK, RATED + SLACK]}
              goalText={`要 ${RATED} V，电池是 ${job.battery} V`}
            />
          ) : null}
          <Meter
            label="电压起伏"
            value={ripple}
            max={job.ripple * 2.5}
            text={showRipple(ripple)}
            goal={[0, job.ripple]}
            goalText={`不超过 ${showRipple(job.ripple)}`}
          />
          <Meter
            label="开关管温度"
            value={s.temp - 20}
            max={80}
            text={`${s.temp.toFixed(0)} °C`}
            goal={[0, HOT - 20]}
            goalText={`不超过 ${HOT} °C`}
          />
          <Meter
            label="线圈重量"
            value={grams}
            max={job.henries * GRAMS_PER_HENRY * 2.5}
            text={`${grams.toFixed(1)} 克`}
            goal={[0, job.henries * GRAMS_PER_HENRY * 1.001]}
            goalText={`不超过 ${(job.henries * GRAMS_PER_HENRY).toFixed(1)} 克`}
          />
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && setGoing(true)}>
          <div className="g-sliders">
            {withDuty ? (
              <Slider compact disabled={going} label="接通时间占比" hint="决定电压高低" unit="%" value={duty} onChange={setDuty} min={10} max={90} />
            ) : null}
            <Slider
              compact
              disabled={going}
              label="开关频率"
              hint="每秒开关多少千次"
              unit="kHz"
              value={f}
              onChange={setF}
              min={100e3}
              max={3e6}
              log
              format={(v) => (v / 1e3).toFixed(0)}
            />
            <Slider
              compact
              disabled={going}
              label="电感量"
              hint="越大越稳，也越重"
              unit="µH"
              value={henries}
              onChange={setHenries}
              min={3.3e-6}
              max={47e-6}
              log
              format={(v) => (v * 1e6).toFixed(1)}
            />
          </div>
          <button type="button" className="g-btn" onClick={() => setGoing(true)} disabled={going}>
            起飞
          </button>
        </div>
      </Dock>
    </>
  )
}

export const LightDrone = (p: RoundProps) => <DroneJob {...p} jobs={LIGHT} withDuty={false} />
export const BatteryDrone = (p: RoundProps) => <DroneJob {...p} jobs={BATTERY} withDuty />
