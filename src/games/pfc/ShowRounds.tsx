import { useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Bulbs, Singer } from './art'
import { BEAT, BUS, busVolts, MAINS, MAINS_PEAK, SOCKET } from './physics'

const HIGH = 450
const LOW = 350
const GREEN: [number, number] = [375, 425]
/** Seconds of play per half cycle of the mains. */
const PACE = 0.9
const PARTY = 1.2
const LANE_TOP = 3600

type Song = { name: string; watts: number; beats: number }
type Plan = {
  songs: Song[]
  /** Mains voltage at a beat, straight lines between. */
  mains?: [number, number][]
}

const song = (name: string, watts: number, beats: number): Song => ({ name, watts, beats })

const SHOW: Plan[] = [
  { songs: [song('吉他', 1100, 5), song('全乐队', 2200, 8), song('吉他', 1100, 5)] },
  {
    songs: [
      song('开场', 1100, 4),
      song('鼓手独奏', 2600, 6),
      song('清唱', 700, 5),
      song('灯海', 2800, 6),
      song('吉他', 1800, 4),
      song('大合唱', 3000, 5),
      song('谢幕', 1100, 4),
    ],
  },
]
const EVENING: Plan[] = [
  {
    songs: [song('开场', 1500, 5), song('大合唱', 2600, 14), song('清唱', 1000, 5), song('返场', 2600, 7)],
    mains: [[0, 220], [7, 220], [12, 185], [17, 185], [21, 220], [25, 220], [28, 190], [40, 190]],
  },
]

function mainsAt(plan: Plan, beat: number) {
  const m = plan.mains
  if (!m) return MAINS
  const i = m.findIndex(([at]) => at > beat)
  if (i < 0) return m[m.length - 1][1]
  const [t0, v0] = m[i - 1]
  const [t1, v1] = m[i]
  return v0 + ((v1 - v0) * (beat - t0)) / (t1 - t0)
}

function songAt(plan: Plan, beat: number) {
  let from = 0
  for (const s of plan.songs) {
    if (beat < from + s.beats) return s
    from += s.beats
  }
  return plan.songs[plan.songs.length - 1]
}

const kw = (watts: number) => `${(watts / 1000).toFixed(1)} kW`

function Show({ plans, step, nextStep, win, fail, live, misses }: RoundProps & { plans: Plan[] }) {
  /** Every try starts in balance, or a bad setting would end the next one at once. */
  const balanced = Math.round((plans[step].songs[0].watts / MAINS) * 2) / 2
  const [amps, setAmps] = useState(balanced)
  const [dark, setDark] = useState(false)
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const still = useReducedMotion()
  const plan = plans[step]
  const end = plan.songs.reduce((sum, s) => sum + s.beats, 0)
  const pace = PACE + Math.min(3, misses) * 0.1

  const s = useSim(
    live,
    () => ({
      time: 0,
      beat: 0,
      volts: BUS,
      /** What the current loop follows now: the setting at the last zero crossing. */
      amps: balanced,
      mains: MAINS,
      trail: [] as [number, number][],
      fed: [] as [number, number][],
      green: 0,
      party: 0,
    }),
    (s, dt) => {
      s.time += dt
      if (s.party > 0) {
        s.party -= dt
        if (s.party > 0) return
        if (step === plans.length - 1) return win(`歌手有 ${Math.round((s.green / end) * 100)}% 的时间站在绿区里。`)
        Object.assign(s, { beat: 0, volts: BUS, trail: [], fed: [], green: 0 })
        return nextStep()
      }
      const parts = 6
      for (let k = 0; k < parts; k++) {
        const was = Math.floor(s.beat)
        const step = dt / pace / parts
        s.beat += step
        if (Math.floor(s.beat) !== was) s.amps = amps
        s.mains = mainsAt(plan, s.beat)
        s.volts = busVolts(s.volts, s.amps, s.mains, songAt(plan, s.beat).watts, s.beat % 1, step * BEAT)
        if (s.volts >= GREEN[0] && s.volts <= GREEN[1]) s.green += step
      }
      s.trail = [...s.trail.filter(([b]) => b > s.beat - 8), [s.beat, s.volts]]
      s.fed = [...s.fed.filter(([b]) => b > s.beat - 8), [s.beat, s.amps * s.mains]]
      const load = songAt(plan, s.beat).watts
      const inOut = `进来 ${kw(s.amps * s.mains)}，用掉 ${kw(load)}。`
      if (s.volts > HIGH) {
        setDark(true)
        return fail({
          title: '母线冲过 450 V',
          hint: `${inOut}用不完的电全堆在电容里。真机在更低的电压就要停机保护，不然母线电容会爆裂，断电后还存着致命的电。下一首歌小声，就提前把电流调小。`,
        })
      }
      if (s.volts < LOW) {
        setDark(true)
        return fail({
          title: '母线掉到 350 V，音响全停了',
          hint: s.mains < 210
            ? `${inOut}电网只剩 ${Math.round(s.mains)} V，要同样的功率，就得要更大的电流。灯灭了，母线上还有 350 V，碰到照样致命。`
            : `${inOut}不够的部分只能靠电容垫着。让橙线追上方块的高度。灯灭了，母线上还有 350 V，碰到照样致命。`,
        })
      }
      if (s.beat >= end) s.party = PARTY
    },
  )

  const compact = height < 340
  const joy = s.party > 0
  const laneBase = height - 6
  const laneRoof = laneBase - (compact ? 104 : 124)
  const floor = laneRoof - 12
  const roof = compact ? 38 : 44
  const y = (v: number) => floor - ((v - 300) / 165) * (floor - roof)
  const laneY = (w: number) => laneBase - (Math.min(w, LANE_TOP) / LANE_TOP) * (laneBase - laneRoof)
  const beatPx = Math.max(35, width / 14)
  const nowX = width * (compact ? 0.4 : 0.36)
  const x = (beat: number) => nowX + (beat - s.beat) * beatPx
  const path = (points: [number, number][], h: (v: number) => number) =>
    points.map(([b, v], i) => `${i ? 'L' : 'M'}${x(b).toFixed(1)} ${h(v).toFixed(1)}`).join('')
  const green = s.volts >= GREEN[0] && s.volts <= GREEN[1]
  const incoming = amps * s.mains
  const blocks = plan.songs.map((song, i) => ({ song, from: plan.songs.slice(0, i).reduce((sum, p) => sum + p.beats, 0) }))

  return (
    <>
      <Stage wide>
        <div className="g-scope" ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" aria-label={`母线 ${Math.round(s.volts)} 伏，进来 ${kw(s.amps * s.mains)}，用掉 ${kw(songAt(plan, s.beat).watts)}`}>
              <Bulbs width={width} y={4} glow={dark ? 0 : green || joy ? 1 : 0.35} />
              <rect className="g-band is-goal" x="0" width={width} y={y(GREEN[1])} height={y(GREEN[0]) - y(GREEN[1])} />
              {[HIGH, LOW].map((v) => (
                <g key={v}>
                  <path className="pfc-limit" d={`M0 ${y(v)}H${width}`} />
                  <text className="pfc-text" x={width - 8} y={y(v) + (v === HIGH ? 15 : -6)} textAnchor="end">
                    {v === HIGH ? '450 V 上限' : '350 V 下限'}
                  </text>
                </g>
              ))}
              <path className="pfc-peak" d={`M0 ${y(MAINS_PEAK)}H${width}`} />
              <text className="pfc-text is-dim" x={width - 8} y={y(MAINS_PEAK) - 5} textAnchor="end">
                220 V 电网的峰值 311 V
              </text>
              {plan.mains ? (
                <text className={`pfc-text is-mains${s.mains < 212 ? ' is-low' : ''}`} x={width - 8} y={y(BUS) + 5} textAnchor="end">
                  电网 {Math.round(s.mains)} V
                </text>
              ) : null}
              <path className="pfc-bus" d={path(s.trail, y)} />

              {blocks.map(({ song, from }) => {
                const left = Math.max(-4, x(from))
                const right = Math.min(width + 4, x(from + song.beats))
                if (right - left < 4) return null
                return (
                  <g key={from}>
                    <rect className={`pfc-song${s.beat >= from && s.beat < from + song.beats ? ' is-now' : ''}`} x={left + 1.5} y={laneY(song.watts)} width={right - left - 3} height={laneBase - laneY(song.watts)} rx="5" />
                    {right - left > 62 ? (
                      <text className="pfc-song-name" x={Math.max(left, 0) + 9} y={laneBase - 8}>
                        {song.name}
                        {right - left > 130 ? ` ${kw(song.watts)}` : ''}
                      </text>
                    ) : null}
                  </g>
                )
              })}
              <path className="pfc-fed" d={path(s.fed, laneY)} />
              <path className="pfc-fed is-next" d={`M${nowX} ${laneY(incoming)}H${width}`} />
              <text className="pfc-text is-fed" x={width - 8} y={laneY(incoming) + (incoming > 2900 ? 17 : -7)} textAnchor="end">
                进来 {kw(incoming)}
              </text>
              <path className="pfc-cursor" d={`M${nowX} ${laneRoof - 6}V${laneBase}`} />
              <Singer x={nowX} y={y(s.volts)} floor={floor} mood={dark ? 'dark' : green ? 'happy' : 'worried'} time={still ? 0 : s.time} size={compact ? 0.8 : 1} />
              <text className="pfc-text is-bus" x={nowX - 34} y={y(s.volts) - 12} textAnchor="end">
                {Math.round(s.volts)} V
              </text>
            </svg>
          ) : null}
          <em className="hazard-tag pfc-tag" style={{ top: y(330) - 11 }}>高压母线</em>
        </div>
      </Stage>
      <Dock>
        <Slider
          label="输入电流"
          hint="形状由控制器捏好了，你管大小"
          unit="A"
          value={amps}
          onChange={setAmps}
          min={0}
          max={SOCKET}
          step={0.5}
          format={(v) => v.toFixed(1)}
          ends={['进来得少', '16 A 极限']}
        />
      </Dock>
    </>
  )
}

export const PlayTheShow = (props: RoundProps) => <Show {...props} plans={SHOW} />
export const EveningPeak = (props: RoundProps) => <Show {...props} plans={EVENING} />
