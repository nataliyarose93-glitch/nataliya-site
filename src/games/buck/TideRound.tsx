import { useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Craft, ReefLamp } from './art'
import { DriveControls, useDrive } from './drive'
import { RATED } from './physics'
import { heightScale } from './scale'
import { Sea } from './Sea'

const LAMP = 12
const SLACK = 0.9
/** Input voltage over time, from the moment the lamp first lights. */
const TIDES: [number, number][][] = [
  [[0, 17], [1.5, 17], [6, 12.6], [10, 8.5], [13, 8.5]],
  [[0, 8.5], [1, 8.5], [5, 12.2], [8.5, 17], [10, 17], [14.5, 11.8], [17, 9], [19, 9]],
]
const DARK = 4
const PARTY = 1
const LAG = 0.2

function seaAt(tide: [number, number][], t: number) {
  const i = tide.findIndex(([at]) => at > t)
  if (i < 0) return tide[tide.length - 1][1]
  const [t0, v0] = tide[i - 1]
  const [t1, v1] = tide[i]
  return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)
}

export function HoldTheLamp({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  const drive = useDrive(kept)
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const [popped, setPopped] = useState(false)
  const still = useReducedMotion()
  const tide = TIDES[step]
  const end = tide[tide.length - 1][0]
  const patience = DARK + Math.min(3, misses)

  const s = useSim(live, () => ({ time: 0, t: -1, sea: TIDES[step][0][1], volts: 0, dark: 0, over: 0, lit: 0, party: 0 }), (s, dt) => {
    s.time += dt
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      if (step === TIDES.length - 1) return win(`你让灯亮了 ${Math.round((s.lit / end) * 100)}% 的时间。`)
      Object.assign(s, { t: -1, dark: 0, lit: 0 })
      return nextStep()
    }
    // The tide waits until the lamp has been lit once.
    if (s.t >= 0) s.t += dt
    s.sea = seaAt(tide, Math.max(0, s.t))
    s.volts = ease(s.volts, drive.volts(s.sea), dt, LAG)
    s.over = s.volts > RATED ? s.over + dt : 0
    if (s.over > 0.2) {
      setPopped(true)
      drive.restartAtZero()
      return fail({ title: '冲得太高，电容爆了', hint: '起飞接法只要推一点点。海面在 9 V 时，25% 左右就够 12 V。真的电容爆开，会伤到眼睛。' })
    }
    const lit = Math.abs(s.volts - LAMP) <= SLACK
    if (lit && s.t < 0) s.t = 0
    if (s.t < 0) return
    if (lit) s.lit += dt
    s.dark = lit ? 0 : s.dark + dt
    if (s.dark > patience)
      return fail({
        title: '灯灭太久，船迷路了',
        hint: s.sea < LAMP
          ? drive.kind === 'buck' ? '海面低过了 12 V，下潜接法够不着灯。改成起飞接法。' : '海面往下退，接通的时间要长一点。'
          : drive.kind === 'boost' ? '海面高过了 12 V，起飞接法降不下来。改成下潜接法，再推到七成左右。' : '海面往上涨，接通的时间要短一点。',
      })
    if (s.t >= end) s.party = PARTY
  })

  const y = heightScale(height, 26)
  const compact = height < 340
  const size = compact ? 0.72 : 0.95
  const craftX = width * 0.32
  const lampX = width * (compact ? 0.64 : 0.7)
  const joy = s.party > 0
  const lit = joy || Math.abs(s.volts - LAMP) <= SLACK
  const craftY = y(s.volts) - (s.volts < 1.2 ? 12 : 0)
  const time = still ? 0 : s.time
  const falling = seaAt(tide, Math.max(0, s.t) + 0.3) - s.sea

  return (
    <>
      <Stage wide>
        <div className="g-scope sea-scope" ref={ref}>
          {width > 0 ? (
            <Sea
              width={width}
              height={height}
              sea={s.sea}
              y={y}
              time={time}
              ticks={[0, 6, 12, 18]}
              summary={`海面 ${s.sea.toFixed(1)} 伏，小船在 ${s.volts.toFixed(1)} 伏，灯要 12 伏`}
            >
              <rect className="g-band is-goal" x="0" width={width} y={y(LAMP + SLACK)} height={y(LAMP - SLACK) - y(LAMP + SLACK)} />
              <text className="sea-text is-sea" x={width - 10} y={y(s.sea) - 8} textAnchor="end">
                海面 {s.sea.toFixed(1)} V{falling < -0.05 ? ' ↓' : falling > 0.05 ? ' ↑' : ''}
              </text>
              <path className={`sea-cable${lit ? ' is-lit' : ''}`} d={`M${craftX + 34 * size} ${craftY}C${(craftX + lampX) / 2} ${craftY + 40} ${(craftX + lampX) / 2} ${y(LAMP) + 40} ${lampX - 15} ${y(LAMP)}`} />
              <ReefLamp x={lampX} lamp={y(LAMP)} floor={y(0)} lit={lit} flicker={s.volts > LAMP * 0.7} />
              <Craft
                x={craftX}
                y={craftY}
                rig={drive.kind === 'buck' ? 'dive' : 'fly'}
                mood={popped ? 'dead' : lit ? 'happy' : 'worried'}
                turn={time}
                size={size}
                smoke={popped}
              />
              <text className="sea-text is-now" x={craftX} y={craftY + 32 * size + 8} textAnchor="middle">
                {s.volts.toFixed(1)} V
              </text>
              <g transform={`translate(${width - 130} 14)`}>
                <rect className="sea-track" width="120" height="10" rx="5" />
                <rect className="sea-done" width={120 * (joy ? 1 : Math.max(0, s.t) / end)} height="10" rx="5" />
              </g>
            </Sea>
          ) : null}
          <span className="g-plot-title">{s.t < 0 ? '先把灯点亮，潮水就开始动' : '船进港之前，别让灯灭'}</span>
          {s.dark > 0.6 && !joy ? (
            <span className="sea-notice" role="status">灯灭了，还能撑 {Math.max(0, Math.ceil(patience - s.dark))} 秒</span>
          ) : null}
        </div>
      </Stage>
      <Dock>
        <DriveControls drive={drive} hint="改接法要先断电，所以回到 0" />
      </Dock>
    </>
  )
}
