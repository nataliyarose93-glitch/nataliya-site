import { useMemo, useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useSim, useSize } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Breaker, Bulbs } from './art'
import { Columns } from './Columns'
import { EFFICIENCY, leastAmps, shapeOf, SLICES, SOCKET } from './physics'

const BRIGHT: [number, number] = [2900, 3300]
const ALIKE = 0.98
const MOST = 36
const STEP = 0.5
const HOLD = 1
const PARTY = 1.1
/** Top of the current axis, in A. */
const TOP = 34
/** Only the middle conducts at first, as in a plain rectifier. */
const START = [0, 0, 0, 10, 10, 0, 0, 0]
const PEAK = leastAmps(3000 / EFFICIENCY) * Math.SQRT2

export function ShapeTheCurrent({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [duties, setDuties] = useState(() => START.map((d, i) => kept.get(`d${i}`) ?? d))
  const [off, setOff] = useState(false)
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const shape = useMemo(() => shapeOf(duties.map((d) => d / 100)), [duties])
  const { amps, powerFactor } = shape
  const watts = shape.watts * EFFICIENCY
  const bright = watts >= BRIGHT[0] && watts <= BRIGHT[1]
  const good = bright && amps <= SOCKET && (step === 0 || powerFactor >= ALIKE)

  const set = (index: number, value: number) => {
    kept.set(`d${index}`, value)
    setDuties((now) => now.map((d, i) => (i === index ? value : d)))
  }

  const trip = () => {
    setOff(true)
    // Come back with a load the breaker can hold, or the retry would trip at once.
    let next = duties
    while (shapeOf(next.map((d) => d / 100)).amps > SOCKET * 0.8) next = next.map((d) => Math.round(d * 1.8) / 2)
    next.forEach((d, i) => kept.set(`d${i}`, d))
    const piled = amps > 40
    fail({
      title: piled ? '电流越堆越高，跳闸了' : `${amps.toFixed(1)} A，插座跳闸了`,
      hint: piled
        ? '电压高的那几段接通太久，线圈来不及放空，电流一轮轮往上堆。真实电路里，开关管会先烧坏。'
        : powerFactor < 0.85
          ? '游戏里跳得快。真的断路器，超一两安可能一个多小时都不跳，电线和插头一直发热，会起火。电流全挤在中间，让两边的柱子分担一点，同样的功率，电流会小很多。'
          : '游戏里跳得快。真的断路器，超一两安可能一个多小时都不跳，电线和插头一直发热，会起火。把最高的几根柱子压低一点。',
    })
  }

  const s = useSim(live, () => ({ heat: 0, held: 0, party: 0, glow: 0 }), (s, dt) => {
    s.glow = ease(s.glow, watts / 3000, dt, 0.15)
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      if (step === 1) return win(`同样约 3 kW，现在只要 ${amps.toFixed(1)} A，已经算上 5% 的损耗。`)
      s.held = 0
      return nextStep()
    }
    s.heat = Math.max(0, s.heat + (amps > SOCKET ? Math.min(1.8, 0.35 + (amps / SOCKET - 1) * 2) : -1) * dt)
    if (s.heat >= 1) return trip()
    s.held = good ? s.held + dt : 0
    if (s.held >= HOLD) {
      s.heat = 0
      s.party = PARTY
    }
  })

  const base = height - 8
  const roof = 52
  const x = (t: number) => t * width
  const y = (a: number) => base - (Math.min(a, TOP * 1.2) / TOP) * (base - roof)
  const line = shape.points.map(([t, a], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(a).toFixed(1)}`).join('')
  const target = Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${x(i / 60).toFixed(1)} ${y(PEAK * Math.sin((Math.PI * i) / 60)).toFixed(1)}`).join('')

  return (
    <>
      <Stage wide>
        <div className="pfc-shape">
          <div className="pfc-screen" ref={ref}>
            {width > 0 ? (
              <svg width={width} height={height} role="img" aria-label={`输入电流 ${amps.toFixed(1)} 安，输出功率 ${(watts / 1000).toFixed(2)} 千瓦，形状和电压像 ${Math.round(powerFactor * 100)}%`}>
                {Array.from({ length: SLICES - 1 }, (_, i) => (
                  <path key={i} className="pfc-cut" d={`M${x((i + 1) / SLICES)} ${roof}V${base}`} />
                ))}
                <Bulbs width={width - 62} y={6} glow={off ? 0 : s.glow} />
                <path className="pfc-now" d={`${line}Z`} />
                <path className="pfc-now-line" d={line} />
                <path className="pfc-target" d={target} />
                <path className="pfc-ground" d={`M0 ${base}H${width}`} />
                <Breaker x={width - 28} y={34} heat={Math.min(1, s.heat)} off={off} />
                <text className="pfc-text" x="8" y={roof + 16}>
                  虚线是电压的形状
                </text>
              </svg>
            ) : null}
          </div>
          <Columns values={duties} onChange={set} max={MOST} step={STEP} />
        </div>
      </Stage>
      <Dock>
        <p className="pfc-tip">拖柱子。越高，这一小段接通越久，电流也越大。</p>
        <div className="pfc-meters">
          <Meter label="输出" value={watts} max={4500} text={`${(watts / 1000).toFixed(2)} kW`} goal={BRIGHT} />
          <Meter label="输入" value={amps} max={24} text={`${amps > 99 ? '99+' : amps.toFixed(1)} A`} goal={[0, SOCKET]} />
          {step === 1 ? (
            <Meter label="和电压像" value={Math.max(0, powerFactor - 0.6)} max={0.4} text={`${(powerFactor * 100).toFixed(0)}%`} goal={[ALIKE - 0.6, 0.4]} />
          ) : null}
        </div>
      </Dock>
    </>
  )
}
