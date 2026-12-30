import { useState } from 'react'
import type { GameProps } from '../../levels/types'
import { Dock, Game, Stage, type Round, type RoundProps } from '../kit/Game'
import { ease, useReducedMotion, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Plot } from '../kit/Plot'
import { Slider } from '../kit/Slider'
import { squareWave } from '../kit/wave'
import { Bulb, Egg } from './art'
import { linearLoss, outputVolts, switchingLoss } from './physics'

/** The filament follows the voltage in a moment, not instantly, so brushing past the limit is safe. */
const LAMP_LAG = 0.12
const POP_AT = 1.3
const POP_AFTER = 0.35

const mood = (volts: number, rated: number) =>
  volts > rated * 1.12 ? 'worried' : volts < rated * 0.85 ? 'sleepy' : 'happy'

/* —— Round 1: duty alone —— */

const SUPPLY = 12
const LAMPS = [3, 9, 6]
const BLIND = 2
const HOLD = 0.9
const PARTY = 0.9
const near = (volts: number, rated: number) => Math.abs(volts - rated) <= 0.35

function LightTheLamp({ step, nextStep, win, fail, live }: RoundProps) {
  const [duty, setDuty] = useState(0)
  const [powered, setPowered] = useState(step !== BLIND)
  const [popped, setPopped] = useState(false)
  const still = useReducedMotion()
  const rated = LAMPS[step]

  const s = useSim(live, () => ({ volts: 0, hold: 0, over: 0, party: 0, phase: 0 }), (s, dt) => {
    if (!still) s.phase += dt * 0.8
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      s.hold = 0
      if (step === LAMPS.length - 1) return win()
      if (step + 1 === BLIND) {
        setPowered(false)
        setDuty(0)
        s.volts = 0
      }
      return nextStep()
    }
    s.volts = ease(s.volts, powered ? outputVolts(SUPPLY, duty / 100) : 0, dt, LAMP_LAG)
    s.over = s.volts > rated * POP_AT ? s.over + dt : 0
    if (s.over > POP_AFTER) {
      setPopped(true)
      return fail({
        title: '砰！灯烧了',
        hint: `${s.volts.toFixed(1)} V 太高了，这只灯只能用 ${rated} V。接通的时间短一点。`,
      })
    }
    s.hold = near(s.volts, rated) ? s.hold + dt : 0
    if (s.hold >= HOLD) s.party = PARTY
  })

  const asking = step === BLIND && !powered
  const joy = s.party > 0
  const wave = squareWave(duty / 100, s.phase, 4, SUPPLY)
  return (
    <>
      <Stage>
        <div className="g-panel g-scene">
          <div className="g-figure" key={step}>
            <Bulb
              glow={(s.volts / rated) ** 2}
              mood={popped ? 'dead' : joy ? 'happy' : mood(s.volts, rated)}
              ring={joy ? 1 : s.hold / HOLD}
              label={`${rated} V`}
            />
          </div>
          {asking ? (
            <button type="button" className="g-btn" onClick={() => setPowered(true)}>
              通电！
            </button>
          ) : (
            <Meter
              label={joy ? '亮了！' : '灯上的电压'}
              value={s.volts}
              max={SUPPLY}
              text={`${s.volts.toFixed(1)} V`}
              goal={[rated - 0.35, rated + 0.35]}
              goalText={`目标 ${rated} V，输入 ${SUPPLY} V`}
            />
          )}
        </div>
        <Plot
          title="开关：通、断、通、断"
          summary={`开关在 ${duty}% 的时间里接通，输出平均 ${outputVolts(SUPPLY, duty / 100).toFixed(1)} V`}
          x={[0, 4]}
          y={[0, 15]}
          traces={[
            { points: wave, tone: 'main', fillTo: 0 },
            ...(asking ? [] : [{ points: [[0, s.volts], [4, s.volts]] as [number, number][], tone: 'second' as const }]),
          ]}
          marks={[
            { at: SUPPLY, text: `输入 ${SUPPLY} V`, tone: 'main' },
            ...(asking ? [] : [{ at: s.volts, text: '灯上的电压', tone: 'second' as const }]),
          ]}
        />
      </Stage>
      <Dock>
        <Slider label="接通时间占比" hint="一个周期里，开关接通多久" unit="%" value={duty} onChange={setDuty} min={0} max={100} />
      </Dock>
    </>
  )
}

/* —— Round 2: the input moves —— */

const RATED = 5
const FIXED_F = 200e3
/** Seconds inside the band: first a slow drift, then a rough one. */
const STEADY_FOR = [7, 14]
/** Both supplies sit on the same heat sink. */
const SINK = 8
const ROOM = 25
/** Input voltage over time, repeating. */
const DRIFTS: [number, number][][] = [
  [[0, 12], [0.6, 12], [3, 9], [4.5, 9], [8, 14], [9.5, 14], [11.5, 12]],
  [[0, 12], [0.5, 12], [2.5, 18], [4, 18], [7, 8], [8.5, 8], [10.5, 14], [11.5, 14], [13.5, 9], [14.5, 9], [16, 12]],
]
function supplyAt(drift: [number, number][], t: number) {
  const time = t % drift[drift.length - 1][0]
  const i = drift.findIndex(([at]) => at > time)
  const [t0, v0] = drift[i - 1]
  const [t1, v1] = drift[i]
  return v0 + ((v1 - v0) * (time - t0)) / (t1 - t0)
}

function HoldSteady({ step, nextStep, win, fail, live }: RoundProps) {
  const [duty, setDuty] = useState(25)
  const [popped, setPopped] = useState(false)
  const still = useReducedMotion()

  const s = useSim(live, () => ({
    volts: 3, vin: 12, time: -1, steady: 0, over: 0, party: 0, phase: 0, held: 0, oldHeat: 0, newHeat: 0, oldTemp: ROOM, newTemp: ROOM,
  }), (s, dt) => {
    if (!still) s.phase += dt * 0.8
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      if (step === DRIFTS.length - 1)
        return win(
          `你的开关平均只发热 ${(s.newHeat / s.held).toFixed(2)} 瓦，老式电源是 ${(s.oldHeat / s.held).toFixed(1)} 瓦。`,
        )
      s.steady = 0
      s.time = 0
      return nextStep()
    }
    const before = s.vin
    // The input waits until the player has found 5 V once.
    if (s.time >= 0) s.time += dt
    s.vin = supplyAt(DRIFTS[step], Math.max(0, s.time))
    const d = duty / 100
    s.volts = ease(s.volts, outputVolts(s.vin, d), dt, LAMP_LAG)
    const oldLoss = linearLoss(s.vin, RATED)
    const newLoss = switchingLoss(s.vin, d, FIXED_F)
    s.oldTemp = ease(s.oldTemp, ROOM + SINK * oldLoss, dt, 2.5)
    s.newTemp = ease(s.newTemp, ROOM + SINK * newLoss, dt, 2.5)
    s.over = s.volts > RATED * POP_AT ? s.over + dt : 0
    if (s.over > POP_AFTER) {
      setPopped(true)
      return fail({
        title: '砰！灯烧了',
        hint: s.vin > before + 1e-6 ? '输入在升高，接通的时间要跟着变短。' : `输入 ${s.vin.toFixed(0)} V 时，接通的时间要短一点。`,
      })
    }
    if (Math.abs(s.volts - RATED) <= 0.4) {
      if (s.time < 0) s.time = 0
      s.steady += dt
      s.held += dt
      s.oldHeat += oldLoss * dt
      s.newHeat += newLoss * dt
    }
    if (s.steady >= STEADY_FOR[step]) s.party = PARTY
  })

  const top = 21
  const joy = s.party > 0
  return (
    <>
      <Stage>
        <div className="g-panel g-scene">
          <div className="g-duel">
            <figure>
              <Egg celsius={s.oldTemp} />
              <figcaption>
                <b>老式线性电源</b>
                <span className="g-hot">{s.oldTemp.toFixed(0)} °C</span>
              </figcaption>
            </figure>
            <figure>
              <Egg celsius={s.newTemp} />
              <figcaption>
                <b>你的开关电源</b>
                <span>{s.newTemp.toFixed(0)} °C</span>
              </figcaption>
            </figure>
          </div>
          <div className="g-with-lamp">
            <Bulb glow={(s.volts / RATED) ** 2} mood={popped ? 'dead' : joy ? 'happy' : mood(s.volts, RATED)} ring={joy ? 1 : s.steady / STEADY_FOR[step]} />
            <Meter
              label={joy ? '稳住了！' : '灯上的电压'}
              value={s.volts}
              max={10}
              text={`${s.volts.toFixed(1)} V`}
              goal={[RATED - 0.4, RATED + 0.4]}
              goalText={s.time < 0 ? '先调到 5 V，输入就开始晃' : `已经稳住 ${Math.min(STEADY_FOR[step], Math.floor(s.steady))} / ${STEADY_FOR[step]} 秒`}
            />
          </div>
        </div>
        <Plot
          title="输入越高，块越高"
          summary={`输入 ${s.vin.toFixed(0)} V，灯上 ${s.volts.toFixed(1)} V`}
          x={[0, 4]}
          y={[0, top]}
          bands={[{ from: RATED - 0.4, to: RATED + 0.4, tone: 'goal' }]}
          traces={[
            { points: squareWave(duty / 100, s.phase, 4, s.vin), tone: 'main', fillTo: 0 },
            { points: [[0, s.volts], [4, s.volts]], tone: 'second' },
          ]}
          marks={[{ at: s.vin, text: `输入 ${s.vin.toFixed(1)} V`, tone: 'main' }]}
        />
      </Stage>
      <Dock>
        <Slider label="接通时间占比" hint="一个周期里，开关接通多久" unit="%" value={duty} onChange={setDuty} min={0} max={100} />
      </Dock>
    </>
  )
}

const ROUNDS: Round[] = [
  {
    id: 'duty',
    name: '点灯',
    goals: ['拖动滑块，点亮 3 V 的小灯', '换成 9 V 的灯，再点亮它', '6 V 的灯：先猜位置，再通电'],
    View: LightTheLamp,
    won: {
      title: '三盏灯都亮了',
      text: '接通的时间越长，灯得到的电压越高。你手里的这个比例，工程师叫它“占空比”。',
    },
  },
  {
    id: 'steady',
    name: '稳住',
    goals: ['输入电压在慢慢变，把小灯稳在 5 V', '晃得更厉害了，继续稳住'],
    View: HoldSteady,
    won: {
      title: '一路晃过来，灯一直没事',
      text: '老式电源把多余的电压全变成热，上面的蛋都熟了。你的还是凉的。',
      terms: '这里只算了开关的发热。真实电源还有线圈等损耗，但仍然比老式的小得多。',
    },
  },
]

export default function SmpsGame({ onComplete }: GameProps) {
  return <Game title="开关电源怎么工作" rounds={ROUNDS} onComplete={onComplete} />
}
