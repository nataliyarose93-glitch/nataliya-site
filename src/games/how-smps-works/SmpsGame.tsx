import { useState } from 'react'
import type { GameProps } from '../../levels/types'
import { Dock, Game, Stage, type Round, type RoundProps } from '../kit/Game'
import { ease, useReducedMotion, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Plot } from '../kit/Plot'
import { Slider } from '../kit/Slider'
import { squareWave } from '../kit/wave'
import { Bulb, Chip, Device, Egg } from './art'
import { linearLoss, outputVolts, rippleShape, rippleVolts, switchingLoss } from './physics'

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
const STEADY_FOR = 20
/** Both supplies sit on the same heat sink. */
const SINK = 8
const ROOM = 25
const DRIFT: [number, number][] = [
  [0, 12], [1.5, 12], [4, 9], [6, 9], [9, 14], [11, 14], [13.5, 10], [15, 10], [18.5, 18], [20.5, 18], [24, 8], [26, 8], [29, 12],
]
function supplyAt(t: number) {
  const time = t % DRIFT[DRIFT.length - 1][0]
  const i = DRIFT.findIndex(([at]) => at > time)
  const [t0, v0] = DRIFT[i - 1]
  const [t1, v1] = DRIFT[i]
  return v0 + ((v1 - v0) * (time - t0)) / (t1 - t0)
}

function HoldSteady({ win, fail, live }: RoundProps) {
  const [duty, setDuty] = useState(25)
  const [popped, setPopped] = useState(false)
  const still = useReducedMotion()

  const s = useSim(live, () => ({
    volts: 3, vin: 12, time: -1, steady: 0, over: 0, phase: 0, oldHeat: 0, newHeat: 0, oldTemp: ROOM, newTemp: ROOM,
  }), (s, dt) => {
    if (!still) s.phase += dt * 0.8
    const before = s.vin
    // The input waits until the player has found 5 V once.
    if (s.time >= 0) s.time += dt
    s.vin = supplyAt(Math.max(0, s.time))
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
      s.oldHeat += oldLoss * dt
      s.newHeat += newLoss * dt
    }
    if (s.steady >= STEADY_FOR)
      win(`刚才老式电源平均发热 ${(s.oldHeat / s.steady).toFixed(1)} 瓦，你的开关只有 ${(s.newHeat / s.steady).toFixed(2)} 瓦。`)
  })

  const top = 21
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
            <Bulb glow={(s.volts / RATED) ** 2} mood={popped ? 'dead' : mood(s.volts, RATED)} ring={s.steady / STEADY_FOR} />
            <Meter
              label="灯上的电压"
              value={s.volts}
              max={10}
              text={`${s.volts.toFixed(1)} V`}
              goal={[RATED - 0.4, RATED + 0.4]}
              goalText={s.time < 0 ? '先调到 5 V，输入就开始晃' : `已经稳住 ${Math.floor(s.steady)} / ${STEADY_FOR} 秒`}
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

/* —— Round 3: frequency, with the duty handed over —— */

const LAMP_DUTY = RATED / SUPPLY
/** A small converter chip with little copper around it. */
const CHIP_THERMAL = 200
const BURN = 95
const ORDERS = [
  { kind: 'lamp', ripple: 0.15, room: 25, hot: 60, name: '小灯' },
  { kind: 'radio', ripple: 0.02, room: 25, hot: 60, name: '收音机' },
  { kind: 'camera', ripple: 0.006, room: 45, hot: 65, name: '相机' },
] as const
const WINDOW = 50e-6

const showRipple = (v: number) => (v >= 0.01 ? `${(v * 1e3).toFixed(0)} mV` : `${(v * 1e3).toFixed(1)} mV`)

function PickFrequency({ step, nextStep, win, fail, live }: RoundProps) {
  const [f, setF] = useState(45e3)
  const [burnt, setBurnt] = useState(false)
  const still = useReducedMotion()
  const order = ORDERS[step]
  const ripple = rippleVolts(SUPPLY, LAMP_DUTY, f)
  const target = order.room + CHIP_THERMAL * switchingLoss(SUPPLY, LAMP_DUTY, f)
  const good = ripple <= order.ripple && target <= order.hot

  const s = useSim(live, () => ({ temp: ORDERS[step].room as number, hold: 0, over: 0, party: 0, time: 0 }), (s, dt) => {
    if (!still) s.time += dt
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      s.hold = 0
      return step === ORDERS.length - 1 ? win() : nextStep()
    }
    s.temp = ease(s.temp, target, dt, 0.35)
    s.over = s.temp > BURN ? s.over + dt : 0
    if (s.over > 0.5) {
      setBurnt(true)
      return fail({ title: '芯片冒烟了', hint: '每开关一次都会发一点热。一秒钟开关太多次，热就积起来了。慢一点。' })
    }
    s.hold = good && s.temp <= order.hot ? s.hold + dt : 0
    if (s.hold >= 1.2) s.party = PARTY
  })

  const joy = s.party > 0
  const cycles = WINDOW * f
  const per = cycles > 40 ? 8 : 24
  const count = Math.ceil(cycles * per)
  const shift = s.time * 0.6
  const points = Array.from({ length: count + 1 }, (_, i): [number, number] => {
    const x = Math.min(1, i / (cycles * per))
    return [x, rippleShape(SUPPLY, LAMP_DUTY, f, x * cycles + shift)]
  })
  return (
    <>
      <Stage>
        <div className="g-panel g-scene">
          <div className="g-pair">
            <figure key={step} className="g-figure">
              <Device kind={order.kind} noise={ripple / order.ripple} time={s.time} />
              <figcaption>{joy ? '好用！' : order.name}</figcaption>
            </figure>
            <figure>
              <Chip celsius={s.temp} dead={burnt} />
              <figcaption>开关芯片</figcaption>
            </figure>
          </div>
          <div className="g-pair">
            <Meter
              label="电压波动"
              value={ripple}
              max={order.ripple * 2}
              text={showRipple(ripple)}
              goal={[0, order.ripple]}
              goalText={`不超过 ${showRipple(order.ripple)}`}
            />
            <Meter
              label="芯片温度"
              value={s.temp - 20}
              max={BURN - 20}
              text={`${s.temp.toFixed(0)} °C`}
              goal={[0, order.hot - 20]}
              goalText={`不超过 ${order.hot} °C`}
            />
          </div>
          <div className="g-progress" aria-hidden="true">
            <i style={{ width: `${joy ? 100 : Math.min(100, (s.hold / 1.2) * 100)}%` }} />
          </div>
        </div>
        <Plot
          title="电压的波动，要收进绿色里"
          summary={`每秒开关 ${(f / 1e3).toFixed(0)} 千次，电压波动 ${showRipple(ripple)}`}
          x={[0, 1]}
          y={[-order.ripple * 1.5, order.ripple * 1.5]}
          bands={[{ from: -order.ripple / 2, to: order.ripple / 2, tone: 'goal' }]}
          traces={[{ points, tone: 'second' }]}
        />
      </Stage>
      <Dock>
        <Slider
          label="开关频率"
          hint="每秒开关多少千次"
          unit="kHz"
          value={f}
          onChange={setF}
          min={40e3}
          max={3e6}
          log
          format={(v) => (v / 1e3).toFixed(0)}
          ends={['慢', '快']}
        />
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
    discovery: {
      title: '接通多久，就给多少电压',
      text: '开关只会“通”和“断”。快速切换以后，灯得到的是平均值。',
      formula: '输出电压 = 输入电压 × 接通时间占比',
      terms: '这个占比，工程师叫它“占空比”。',
    },
  },
  {
    id: 'steady',
    name: '稳住',
    goals: ['输入电压在晃，把小灯稳在 5 V'],
    View: HoldSteady,
    discovery: {
      title: '输入变了，改占空比就能稳住',
      text: '线性电源把多余的电压变成热。开关要么全通、要么全断，自己几乎不发热。',
      terms: '这里只算了开关的发热。真实电源还有线圈等损耗，但仍然比线性电源小得多。',
    },
  },
  {
    id: 'frequency',
    name: '调快慢',
    goals: ['小灯在闪，调到不闪、也不烫', '收音机更挑剔，波动要更小', '45 °C 的车里，还要伺候好相机'],
    View: PickFrequency,
    discovery: {
      title: '太慢会抖，太快会烫',
      text: '开关得越快，电压越平稳。可每开关一次都要发一点热，所以频率要选在中间。',
      terms: '电压的小波动叫“纹波”。每次开关发的热叫“开关损耗”。',
    },
  },
]

export default function SmpsGame({ onComplete }: GameProps) {
  return <Game id="how-smps-works" title="开关电源怎么工作" part="basics" rounds={ROUNDS} onComplete={onComplete} />
}
