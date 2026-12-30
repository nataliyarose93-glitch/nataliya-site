import { useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Bars, Load, Scene } from './art'
import { cycleAt } from './cycle'
import { layout } from './layout'
import { conductsTogether, outputVolts } from './physics'

const RATED = 48
const BAND: [number, number] = [47, 49.5]
const BURNT = 53
const MAX = 400
const RUN = 2.8
const JOBS = [{ kHz: 100 }, { kHz: 400 }]
/** As a rule, and on a bad day, in ns. */
const GATES = [
  { name: '左上', shut: 95, worst: 130 },
  { name: '左下', shut: 115, worst: 150 },
  { name: '右上', shut: 105, worst: 140 },
  { name: '右下', shut: 85, worst: 120 },
]
const WORST = Math.max(...GATES.map((g) => g.worst))

const ratioText = (n: number) => n.toFixed(1).replace('.0', '')

/** Round 3: the ratio sets the height, the dead time takes some of it away. */
export function PowerTheMast({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [ratio, setRatio] = useKept(kept, 'ratio', 12)
  const [dead, setDead] = useKept(kept, 'dead', 120)
  const [going, setGoing] = useState(false)
  const [last, setLast] = useState<string>()
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const still = useReducedMotion()
  const { kHz } = JOBS[step]
  const target = outputVolts(ratio, dead * 1e-9, kHz * 1e3)
  /** No short, but too close to one to count as a design. */
  const shorts = conductsTogether(dead, WORST + 20)

  const s = useSim(live, () => ({ t: 0, time: 0, volts: 0, slow: 0, end: '' as '' | 'flood' | 'burnt' }), (s, dt) => {
    if (!going) {
      if (last === undefined) s.volts = ease(s.volts, 0, dt, 0.2)
      return
    }
    s.t += dt
    if (s.end === '' && !still) s.time += dt
    if (s.end !== 'burnt') s.volts = ease(s.volts, s.end === '' ? target : 0, dt, s.end === '' ? 0.4 : 0.2)
    // The gates slow down as the load comes on, so a gap that fits only at first fails on the way.
    s.slow = Math.min(1, s.t / 1.5)
    if (s.end === '' && GATES.some((g) => conductsTogether(dead, g.shut + (g.worst - g.shut) * s.slow))) Object.assign(s, { end: 'flood', t: RUN - 1 })
    if (s.end === '' && s.volts > BURNT) Object.assign(s, { end: 'burnt', t: RUN - 1 })
    if (s.t < RUN) return
    if (s.end === 'flood')
      return fail({ title: '空档不够，母线短路了', hint: `浅色是最慢的时候。最慢的一扇要 ${WORST} ns 才关严，空档得比它长，还要留余量。真的直通，管子会当场炸裂伤人。` })
    if (s.end === 'burnt')
      return fail({ title: '电压太高，基站烧了', hint: `它只要 ${RATED} V。匝比大一点，输出就低一点。` })
    s.t = 0
    setGoing(false)
    if (shorts) return setLast('这次没短路，但空档没留余量')
    if (target < BAND[0]) return setLast(`只有 ${target.toFixed(1)} V，还不够`)
    if (target > BAND[1]) return setLast(`${target.toFixed(1)} V，高了一点`)
    setLast(undefined)
    if (step === JOBS.length - 1) return win(`你的方案：匝比 ${ratioText(ratio)} : 1，空档 ${dead} ns，每秒来回 ${kHz / 10} 万次。`)
    nextStep()
  })

  const L = layout(width, height)
  const flood = s.end === 'flood'
  const share = 2 * dead * 1e-9 * kHz * 1e3
  const c = cycleAt(s.time, 0.12 + share * 0.7)
  const good = going && !shorts && s.t > 1.6 && s.end === '' && target >= BAND[0] && target <= BAND[1]
  const start = () => {
    setLast(undefined)
    setGoing(true)
  }
  return (
    <>
      <Stage wide>
        <div className="g-scope lock-scene" ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-volts={s.volts.toFixed(2)} data-end={s.end}
              aria-label={`匝比 ${ratioText(ratio)} 比 1，空档 ${dead} 纳秒，最慢的闸要 ${WORST} 纳秒，输出要 ${RATED} 伏，现在 ${s.volts.toFixed(1)} 伏`}>
              <Scene L={L} a={flood ? 1 : going ? c.a : 0} b={flood ? 1 : going ? c.b : 0} push={going ? c.push : undefined} level={going ? c.level : 0.5} turn={going ? c.swing : 0} flood={flood} ratio={ratio}>
                <Load L={L} kind="mast" volts={s.volts} glow={0} ring={good ? 1 : 0} good={s.volts >= BAND[0] && s.volts <= BAND[1]}
                  mood={s.end !== '' ? 'dead' : good ? 'happy' : s.volts > 30 ? 'worried' : 'sleepy'} />
              </Scene>
              <Bars L={L} dead={dead} max={MAX} share={share} note={`${(share * 100).toFixed(0)}%`}
                gates={GATES.map((g) => ({ ...g, shut: going ? g.shut + (g.worst - g.shut) * s.slow : g.shut }))} />
              {shorts && !going ? <text className="lock-note is-warn" x={L.strip.right} y={L.small ? L.strip.top - 12 : 24} textAnchor="end">空档没留够余量</text> : null}
            </svg>
          ) : null}
          <span className="g-plot-title">{flood ? '短路了！' : s.end === 'burnt' ? '电压太高了！' : good ? '基站开机了！' : going ? '通电了…' : last ?? `基站要 ${RATED} V，每秒来回 ${kHz / 10} 万次`}</span>
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && !going && start()}>
          <div className="g-sliders">
            <Slider compact label="匝比" hint="左边圈数是右边的几倍" unit=": 1" value={ratio} onChange={setRatio} min={4} max={16} step={0.5} format={ratioText} disabled={going} />
            <Slider compact label="空档" hint="这边开始关，到对面打开" unit="ns" value={dead} onChange={setDead} min={20} max={MAX} step={5} disabled={going} />
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going}>通电</button>
        </div>
      </Dock>
    </>
  )
}
