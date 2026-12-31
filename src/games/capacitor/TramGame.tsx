import { useState } from 'react'
import type { GameProps } from '../../levels/types'
import { Dock, Game, Stage, type Round, type RoundProps } from '../kit/Game'
import { useKept, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Bridge, Rail, roofOf, Station, Tram, type TramMood } from './art'
import { BURN, canSize, REBOOT, ride, step as charge, STRIPE, STRIPES, TRACK, type Gap } from './physics'
import './capacitor.css'

const START = 220e-6
const LIMITS = { min: 100e-6, max: 10e-3 }
const micro = (c: number) => {
  const v = c * 1e6
  const unit = v >= 1000 ? 100 : 10
  return String(Math.round(v / unit) * unit)
}

/** Where things are, from the size of the drawing. Both rounds share it. */
function layout(width: number, height: number) {
  const ground = height * 0.55
  const tram = Math.min(112, Math.max(84, width * 0.1))
  const roof = roofOf(ground, tram)
  const plot = { top: ground + 38, bottom: height - 10 }
  const py = (v: number) => plot.bottom - ((v - 2) / 4) * (plot.bottom - plot.top)
  return { ground, tram, roof, plot, py, can: (c: number) => canSize(c) * 2.35 }
}

const line = (points: [number, number][]) => points.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join('')

/* —— Round 1: get through the dead stretch —— */

const RIDE_TIME = 3
type Leg = { gap: Gap; bridge?: number; preview: boolean }
const LEGS: Leg[] = [
  { gap: { from: 0.09, to: 0.12 }, preview: true },
  { gap: { from: 0.07, to: 0.13 }, bridge: 2700e-6, preview: true },
  { gap: { from: 0.05, to: 0.17 }, bridge: 5200e-6, preview: false },
]
const BRIDGE_AT = 0.86

function CrossTheGap({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [farads, setFarads] = useKept(kept, 'farads', START)
  const [going, setGoing] = useState(false)
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const leg = LEGS[step]
  const L = layout(width, height)
  const road = width - 24 - L.tram
  const px = (t: number) => 12 + L.tram / 2 + (t / TRACK) * road
  const bridgeX = px(TRACK * BRIDGE_AT)

  const trip = ride(farads, leg.gap)
  const dies = trip.find(([, v]) => v < REBOOT)?.[0]
  const tooTall = leg.bridge !== undefined && farads > leg.bridge

  const s = useSim(live, () => ({ t: 0, speed: 1, after: 0, end: '' as '' | 'dead' | 'crash' | 'home' }), (s, dt) => {
    if (!going) return
    if (s.end === '') {
      if (dies !== undefined && s.t >= dies) s.end = 'dead'
      else if (tooTall && px(s.t) + L.can(farads) / 3 >= bridgeX - 26) s.end = 'crash'
      else if (s.t >= TRACK) s.end = 'home'
    }
    // Without its computer the tram still rolls for a moment.
    if (s.end === 'dead') s.speed = Math.max(0, s.speed - dt * 1.6)
    if (s.end === '' || s.end === 'dead') s.t = Math.min(TRACK, s.t + (dt / RIDE_TIME) * TRACK * s.speed)
    if (s.end === '') return
    s.after += dt
    if (s.after < 0.9) return
    if (s.end === 'dead')
      return fail({
        title: '小电脑重启了',
        hint:
          step === 0
            ? '没电的这一段，全靠电容里存的电。电压掉得太快，换大一点的。'
            : '电容里的电没撑到有电的地方。断电时间长几倍，电容也要大几倍。',
      })
    if (s.end === 'crash') return fail({ title: '哐！电容撞桥了', hint: '电容越大，个头也越高。够用就好，别超过虚线。' })
    if (step === LEGS.length - 1) return win()
    Object.assign(s, { t: 0, speed: 1, after: 0, end: '' })
    setGoing(false)
    nextStep()
  })

  const start = () => setGoing(true)
  const dead = s.end === 'dead'
  const mood: TramMood = dead ? 'asleep' : s.end === 'home' ? 'happy' : s.end === 'crash' ? 'nervous' : 'awake'
  const seen = going ? trip.filter(([t]) => t <= s.t) : []
  const now = seen.at(-1)?.[1] ?? trip[0][1]
  const gapMs = Math.round((leg.gap.to - leg.gap.from) * 1e3)
  const draw = (points: [number, number][]) => line(points.map(([t, v]) => [px(t), L.py(v)]))

  return (
    <>
      <Stage wide>
        <div className="g-scope" ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" aria-label={`前面有一段断电 ${gapMs} 毫秒的轨道，电容 ${micro(farads)} 微法，电压 ${now.toFixed(1)} 伏`}>
              <rect className="tram-gap" x={px(leg.gap.from)} width={px(leg.gap.to) - px(leg.gap.from)} y={L.ground} height={height - L.ground} />
              <Rail from={0} to={px(leg.gap.from)} y={L.ground} live />
              <Rail from={px(leg.gap.from)} to={px(leg.gap.to)} y={L.ground} live={false} />
              <Rail from={px(leg.gap.to)} to={width} y={L.ground} live />
              <text className="tram-note is-quiet" x={(px(leg.gap.from) + px(leg.gap.to)) / 2} y={L.ground + 27} textAnchor="middle">
                断电 {gapMs} ms
              </text>
              {leg.bridge ? (
                <>
                  <path className="tram-limit" d={`M0 ${L.roof - L.can(leg.bridge)}H${bridgeX - 30}`} />
                  <Bridge x={bridgeX} under={L.roof - L.can(leg.bridge)} ground={L.ground} width={36} />
                </>
              ) : (
                <Station x={width - 34} ground={L.ground} height={56} />
              )}
              <Tram
                x={px(s.t)}
                ground={L.ground}
                width={L.tram}
                mood={mood}
                can={L.can(farads)}
                canLabel=""
                roll={going ? s.t * 20 : 0}
                passenger
                lost={s.end === 'crash'}
              />

              <rect className="tram-dangers" x="0" width={width} y={L.py(REBOOT)} height={height - L.py(REBOOT)} />
              <text className="tram-note is-warn" x="10" y={L.py(REBOOT) + 17}>
                低于 3 V，小电脑重启
              </text>
              {leg.preview ? (
                <g className="g-trace is-guide is-dashed">
                  <path className="g-line" d={draw(trip)} />
                </g>
              ) : null}
              <g className="g-trace is-second">
                <path className="g-line" d={draw(seen)} />
              </g>
              <circle cx={px(s.t)} cy={L.py(Math.max(2, now))} r="7" fill="#ffffff" stroke="var(--g-second)" strokeWidth="4" />
              <text className="tram-note is-second" x={width - 10} y={L.py(5) - 8} textAnchor="end">
                {s.end === 'home' ? '到站！' : `小电脑的电压 ${Math.max(0, now).toFixed(1)} V`}
              </text>
            </svg>
          ) : null}
          <span className="g-plot-title">{leg.preview ? '虚线是电压的预告' : '这次没有预告'}</span>
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && start()}>
          <CapacitorSlider value={farads} onChange={setFarads} disabled={going} />
          <button type="button" className="g-btn" onClick={start} disabled={going}>
            发车
          </button>
        </div>
      </Dock>
    </>
  )
}

const CapacitorSlider = (p: { value: number; onChange: (v: number) => void; disabled?: boolean; compact?: boolean }) => (
  <Slider
    label="电容量"
    hint="车顶上的电容能存多少电"
    unit="µF"
    {...p}
    {...LIMITS}
    log
    format={micro}
    ends={p.compact ? undefined : ['小', '大']}
  />
)

/* —— Round 2: power in stripes, with the duty back —— */

/** After a failure the tram waits until the sliders have been left alone this long. */
const SETTLED = 0.8
/** Seconds of tram life per second of play. */
const SLOW = 0.055
const HOLD = 2.6
const BOARDING = 9
const BRIDGE_EVERY = 0.32
const BRIDGE_LIMIT = 3300e-6
const BANDS: [number, number][] = [
  [4.1, 4.9],
  [4.2, 4.8],
]

function StripedTrack({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [farads, setFarads] = useKept(kept, 'farads', 330e-6)
  const [duty, setDuty] = useKept(kept, 'duty', 33)
  const [again] = useState(() => kept.has('lost'))
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const still = useReducedMotion()
  const L = layout(width, height)
  const period = Math.max(50, Math.min(110, width / 9))
  const tramX = width * 0.6
  const [low, high] = BANDS[step]

  const s = useSim(
    live,
    () => ({
      t: 0.05,
      volts: 3.9,
      amps: 0.05,
      // With the settings that just failed, the next failure can come within half a second.
      waits: again,
      set: '',
      idle: 0,
      trail: [] as [number, number][],
      swing: [3.9, 3.9] as [number, number],
      hold: 0,
      bad: 0,
      party: 0,
      end: '' as '' | 'dead' | 'burnt' | 'crash',
      after: 0,
    }),
    (s, dt) => {
      if (s.waits) {
        const now = `${duty} ${farads}`
        if (s.set === '') s.set = now
        else if (s.set !== now) Object.assign(s, { set: now, idle: dt })
        else if (s.idle > 0) s.idle += dt
        s.waits = s.idle < SETTLED
        return
      }
      if (s.end !== '') {
        s.after += dt
        if (s.after < 0.7) return
        kept.set('lost', 1)
        if (s.end === 'crash') return fail({ title: '哐！电容撞桥了', hint: '每隔一会儿就有一座桥。电容别超过虚线。' })
        if (s.end === 'burnt')
          return fail({ title: '小电脑烧了', hint: '平均电压太高。带电的轨道太长了，把接通时间占比调小一点。' })
        return fail({
          title: '小电脑重启了',
          hint: s.swing[1] < low ? '平均电压太低。让带电的轨道长一点。' : '电压晃得太厉害，最低点碰到了 3 V。换大一点的电容。',
        })
      }
      if (s.party > 0) {
        s.party -= dt
        if (s.party > 0) return
        if (step === BANDS.length - 1) return win(`最后，电压上下只差 ${(s.swing[1] - s.swing[0]).toFixed(2)} V。`)
        s.hold = 0
        return nextStep()
      }
      if (step === 1) s.amps = Math.min(0.1, s.amps + (dt * 0.05) / BOARDING)
      const parts = 24
      const d = (dt * SLOW) / parts
      for (let i = 0; i < parts; i++) {
        const on = (s.t / STRIPE) % 1 < duty / 100
        s.volts = charge(s.volts, farads, s.amps, on ? STRIPES : undefined, d)
        s.t += d
        if (i % 4 === 3) s.trail.push([s.t, s.volts])
      }
      while (s.trail.length && s.trail[0][0] < s.t - 0.24) s.trail.shift()
      const last = s.trail.filter(([t]) => t > s.t - STRIPE).map(([, v]) => v)
      s.swing = [Math.min(...last), Math.max(...last)]

      const x = tramX - bridgeOffset(s.t) * (period / STRIPE)
      if (farads > BRIDGE_LIMIT && Math.abs(x - tramX) < 24) s.end = 'crash'
      s.bad = s.volts < REBOOT || s.volts > BURN ? s.bad + dt : 0
      if (s.bad > 0.2) s.end = s.volts > BURN ? 'burnt' : 'dead'

      const ready = step === 0 || s.amps >= 0.0999
      s.hold = ready && s.swing[0] >= low && s.swing[1] <= high ? s.hold + dt : 0
      if (s.hold >= HOLD) s.party = 0.9
    },
  )

  const joy = s.party > 0
  const good = !s.waits && s.swing[0] >= low && s.swing[1] <= high
  const mood: TramMood = s.end === 'dead' ? 'asleep' : s.end === 'burnt' ? 'burnt' : joy || good ? 'happy' : 'nervous'
  const at = (t: number) => tramX + (t - s.t) * (period / STRIPE)
  const first = Math.floor((s.t - ((tramX + 20) / period) * STRIPE) / STRIPE)
  const stripes = Array.from({ length: Math.ceil(width / period) + 3 }, (_, i) => (first + i) * STRIPE)
  const under = L.roof - L.can(BRIDGE_LIMIT)
  const boarding = step === 1 && !s.waits && s.amps < 0.0999

  return (
    <>
      <Stage wide>
        <div className="g-scope" ref={ref}>
          {width > 0 ? (
            <svg
              width={width}
              height={height}
              role="img"
              aria-label={`电压在 ${s.swing[0].toFixed(1)} 到 ${s.swing[1].toFixed(1)} 伏之间晃，目标 ${low} 到 ${high} 伏`}
            >
              <path className="tram-limit" d={`M0 ${under}H${width}`} />
              <text className="tram-note is-quiet" x="10" y={under - 7}>
                桥这么高
              </text>
              {stripes.map((t) => (
                <g key={Math.round(t / STRIPE)}>
                  <Rail from={at(t)} to={at(t + STRIPE * (duty / 100))} y={L.ground} live />
                  <Rail from={at(t + STRIPE * (duty / 100))} to={at(t + STRIPE)} y={L.ground} live={false} />
                </g>
              ))}
              <Tram
                x={tramX}
                ground={L.ground}
                width={L.tram}
                mood={mood}
                can={L.can(farads)}
                canLabel=""
                roll={still ? 0 : s.t * 20}
                passenger={step === 1}
                lost={s.end === 'crash'}
              />
              {[0, 1].map((n) => (
                <Bridge
                  key={n}
                  x={tramX - (bridgeOffset(s.t) - n * BRIDGE_EVERY) * (period / STRIPE)}
                  under={under}
                  ground={L.ground}
                  width={36}
                />
              ))}

              <rect className="g-band is-goal" x="0" width={width} y={L.py(high)} height={L.py(low) - L.py(high)} />
              <rect className="tram-dangers" x="0" width={width} y={L.py(REBOOT)} height={height - L.py(REBOOT)} />
              <text className="tram-note is-warn" x="10" y={L.py(REBOOT) + 17}>
                低于 3 V 就重启
              </text>
              <g className="g-trace is-second">
                <path className="g-line" d={line(s.trail.map(([t, v]) => [at(t), L.py(v)]))} />
              </g>
              <circle cx={tramX} cy={L.py(s.volts)} r="7" fill="#ffffff" stroke="var(--g-second)" strokeWidth="4" />
              <text className={`tram-note ${good ? 'is-ok' : 'is-second'}`} x={width - 10} y={L.py(high) - 8} textAnchor="end">
                {s.waits ? '先调滑块，松手就出发' : joy ? '稳了！' : boarding ? '乘客上车，耗电变多' : good ? '保持住' : '把波形收进绿带'}
              </text>
              <rect x={tramX + 16} y={L.py(low) + 7} width={Math.max(0, width - tramX - 26)} height="8" rx="4" fill="var(--g-surface)" />
              <rect
                x={tramX + 16}
                y={L.py(low) + 7}
                width={Math.max(0, width - tramX - 26) * (joy ? 1 : Math.min(1, s.hold / HOLD))}
                height="8"
                rx="4"
                fill="var(--g-ok-fill)"
              />
            </svg>
          ) : null}
          <span className="g-plot-title">黄色轨道有电，虚线轨道没电</span>
        </div>
      </Stage>
      <Dock>
        <div className="g-sliders">
          <Slider compact label="接通时间占比" hint="带电的轨道有多长" unit="%" value={duty} onChange={setDuty} min={10} max={100} />
          <CapacitorSlider compact value={farads} onChange={setFarads} />
        </div>
      </Dock>
    </>
  )
}

/** Seconds since the last bridge went by, negative while the next one is still ahead. */
const bridgeOffset = (t: number) => ((t + BRIDGE_EVERY * 0.45) % BRIDGE_EVERY) - BRIDGE_EVERY * 0.45

const ROUNDS: Round[] = [
  {
    id: 'gap',
    name: '过断口',
    goals: ['选一颗电容，让电车滑过断口', '断口更长，前面还有一座矮桥', '断电时间翻倍，电容该用多大？'],
    View: CrossTheGap,
    won: {
      title: '断了电，也没掉线',
      text: '电容像一只小水桶：有电时装满，没电时慢慢倒出来。断电时间翻倍，电容也要翻倍。',
    },
  },
  {
    id: 'stripes',
    name: '过斑马线',
    goals: ['轨道时通时断，把波形收进绿带', '乘客上车，耗电翻倍，重新调好'],
    View: StripedTrack,
    won: {
      title: '一个管高低，一个管起伏',
      text: '占空比把电压整体推高或拉低，电容把起伏压小。开关电源的输出端，就是这样变平的。',
      terms: '剩下的这点起伏，工程师叫它“纹波”。',
    },
  },
]

export default function TramGame({ onComplete }: GameProps) {
  return <Game title="电容" rounds={ROUNDS} onComplete={onComplete} />
}
