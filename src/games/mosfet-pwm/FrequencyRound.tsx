import { useState } from 'react'
import { switchingLoss, rippleShape, rippleVolts } from '../how-smps-works/physics'
import { Dock, Stage, type Round, type RoundProps } from '../kit/Game'
import { ease, useReducedMotion, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Plot } from '../kit/Plot'
import { Slider } from '../kit/Slider'
import { Chip, Device } from './art'

/** A finished round for level 4, not registered yet: frequency alone, less ripple against more heat. */

const SUPPLY = 12
const DUTY = 5 / 12
const PARTY = 0.9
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
  const ripple = rippleVolts(SUPPLY, DUTY, f)
  const target = order.room + CHIP_THERMAL * switchingLoss(SUPPLY, DUTY, f)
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
    return [x, rippleShape(SUPPLY, DUTY, f, x * cycles + shift)]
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

export const FREQUENCY_ROUND: Round = {
  id: 'frequency',
  name: '调快慢',
  goals: ['小灯在闪，调到不闪、也不烫', '收音机更挑剔，波动要更小', '45 °C 的车里，还要伺候好相机'],
  View: PickFrequency,
  won: {
    title: '太慢会抖，太快会烫',
    text: '开关得越快，电压越平稳。可每开关一次都要发一点热，所以频率要选在中间。',
    terms: '电压的小波动叫“纹波”。每次开关发的热叫“开关损耗”。',
  },
}
