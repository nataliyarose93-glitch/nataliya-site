import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../../levels/types'
import { Dock, Game, Stage, type Round, type RoundProps } from '../kit/Game'
import { useKept, useSim, useSize } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Balloon } from './art'
import { FindThePath } from './FindThePath'
import { coilAmps, FULL_AMPS } from './physics'
import './inductor.css'

/** Real seconds in the coil per second of play. */
const SLOW = 50e-6
/** The balloon may brush a wall this long, in seconds of play. */
const MERCY = 0.14

/** Corridor as [time, middle, half height] in seconds of play and amps. */
type Knot = [number, number, number]
type Flight = { knots: Knot[]; end: number }

function corridor({ knots }: Flight, t: number): [number, number] {
  const i = knots.findIndex(([at]) => at > t)
  if (i <= 0) {
    const [, c, h] = i === 0 ? knots[0] : knots[knots.length - 1]
    return [c - h, c + h]
  }
  const [t0, c0, h0] = knots[i - 1]
  const [t1, c1, h1] = knots[i]
  const k = (t - t0) / (t1 - t0)
  const c = c0 + (c1 - c0) * k
  const h = h0 + (h1 - h0) * k
  return [c - h, c + h]
}

const TAKE_OFF: Knot = [0, 0.8, 1.2]

const EASY: Flight[] = [
  { knots: [TAKE_OFF, [2.4, 1.4, 0.85], [5, 1.5, 0.6], [8, 1.8, 0.58], [11, 1.4, 0.58]], end: 11 },
  { knots: [TAKE_OFF, [2.4, 1.5, 0.75], [4, 1.7, 0.5], [6.5, 1.1, 0.48], [9, 1.8, 0.48], [11, 1.5, 0.45]], end: 11.5 },
]
const PICKY: Flight[] = [
  { knots: [TAKE_OFF, [2.2, 1.35, 0.7], [3.6, 1.4, 0.42], [7, 1.6, 0.4], [10, 1.3, 0.4]], end: 10 },
  { knots: [TAKE_OFF, [1.8, 1, 0.6], [4.4, 0.85, 0.42], [5, 2, 0.45], [7.4, 1.9, 0.45], [8.2, 1, 0.45], [10, 1.1, 0.45]], end: 10.5 },
]

type FlyProps = RoundProps & {
  flights: Flight[]
  henries: number
  hint: (high: boolean, step: number) => string
  note: (share: number) => string
  /** Sits next to the button. Locked in the air. */
  control?: (locked: boolean) => React.ReactNode
}

function Fly({ step, nextStep, win, fail, live, misses, flights, henries, hint, note, control }: FlyProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const [down, setDown] = useState(false)
  const flight = flights[step]
  // Two or three misses slow the whole world down, coil and scenery alike.
  const pace = Math.max(0.64, 1 - misses * 0.12)

  const s = useSim(
    live,
    () => ({ t: 0, amps: 0, trail: [[0, 0]] as [number, number][], bad: 0, on: 0, flown: 0, end: '' as '' | 'high' | 'low' | 'home', after: 0 }),
    (s, dt) => {
      if (s.end !== '') {
        s.after += dt
        if (s.after < 0.8) return
        if (s.end !== 'home')
          return fail({ title: s.end === 'high' ? '电流太大，保险丝断了' : '电流断了，气球掉下来了', hint: hint(s.end === 'high', step) })
        if (step === flights.length - 1) return win(note(s.on / s.flown))
        Object.assign(s, { t: 0, amps: 0, trail: [[0, 0]], bad: 0, on: 0, flown: 0, end: '', after: 0 })
        // Still holding from the last flight must not launch the next one before the coil is chosen.
        setDown(false)
        return nextStep()
      }
      if (s.t === 0 && !down) return
      const d = dt * pace
      s.t += d
      s.amps = coilAmps(s.amps, henries, down, d * SLOW)
      s.flown += d
      if (down) s.on += d
      s.trail.push([s.t, s.amps])
      if (s.trail.length > 700) s.trail.shift()
      const [lo, hi] = corridor(flight, s.t)
      const out = s.amps > hi || s.amps < lo
      s.bad = out ? s.bad + dt : 0
      if (s.bad > MERCY) s.end = s.amps > hi ? 'high' : 'low'
      else if (s.t >= flight.end) s.end = 'home'
    },
  )

  // Space works from anywhere on the page except on another button, and letting go anywhere counts.
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!live) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== ' ' && !(e.key === 'Enter' && e.target === button.current)) return
      const at = e.target instanceof HTMLElement ? e.target.closest('button, a, summary, input[type=text], input[type=search]') : null
      if (at && at !== button.current) return
      e.preventDefault()
      if (!e.repeat) setDown(e.type === 'keydown')
    }
    const up = () => setDown(false)
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', up)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', up)
    }
  }, [live])
  const press = (e: React.PointerEvent) => {
    if (e.button === 0) setDown(true)
  }

  const waiting = s.t === 0
  const closed = down && s.end === ''
  const me = width * 0.27
  const perSecond = Math.max(74, Math.min(140, width / 8))
  const px = (t: number) => me + (t - s.t) * perSecond
  const py = (a: number) => height - 34 - (a / FULL_AMPS) * (height - 86)
  const from = s.t - me / perSecond
  const samples = Array.from({ length: Math.ceil(width / 8) + 2 }, (_, i) => from + (i * 8) / perSecond)
  const edge = (side: 0 | 1) => samples.map((t, i) => `${i ? 'L' : 'M'}${px(t).toFixed(1)} ${py(corridor(flight, Math.max(0, t))[side]).toFixed(1)}`).join('')
  const top = edge(1)
  const bottom = edge(0)
  const goalX = px(flight.end)

  return (
    <>
      <Stage wide>
        <div className="g-scope air-scene" ref={ref} onPointerDown={press} onContextMenu={(e) => e.preventDefault()}>
          {width > 0 ? (
            <svg
              width={width}
              height={height}
              role="img"
              aria-label={`线圈里的电流 ${s.amps.toFixed(1)} 安，通道 ${corridor(flight, s.t).map((v) => Math.max(0, v).toFixed(1)).join(' 到 ')} 安`}
              data-amps={s.amps.toFixed(3)}
              data-time={s.t.toFixed(3)}
            >
              <path className="air-high" d={`${top}V0H${px(samples[0])}Z`} />
              <path className="air-low" d={`${bottom}V${height}H${px(samples[0])}Z`} />
              <path className="air-corridor" d={`${top}L${bottom.slice(1).split('L').reverse().join('L')}Z`} />
              <path className="air-edge" d={top} />
              <path className="air-edge" d={bottom} />
              <path d={`M${goalX} 0V${height}`} stroke="var(--g-ok-fill)" strokeWidth="6" strokeDasharray="10 8" />
              <g className="g-trace is-second">
                <path className="g-line" d={s.trail.map(([t, a], i) => `${i ? 'L' : 'M'}${px(t).toFixed(1)} ${py(a).toFixed(1)}`).join('')} />
              </g>
              <Balloon
                x={me}
                y={py(s.amps)}
                flame={closed}
                mood={s.end === 'home' ? 'happy' : s.end !== '' ? 'dead' : s.bad > 0 ? 'worried' : 'happy'}
              />
              <text className="g-mark" x={width - 10} y={24} textAnchor="end">
                电流太大
              </text>
              <text className="g-mark" x={width - 10} y={height - 12} textAnchor="end">
                电流太小
              </text>
              <text className="g-mark is-second air-amps" x={me + 34} y={py(s.amps) + 5}>
                {s.amps.toFixed(1)} A
              </text>
            </svg>
          ) : null}
          <span className="g-plot-title">{waiting ? '气球的高度，就是线圈里的电流' : closed ? '开关：接通' : '开关：断开'}</span>
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row">
          {control?.(!waiting)}
          <button
            ref={button}
            type="button"
            data-main-control
            className={`g-btn air-hold${closed ? ' is-down' : ''}`}
            onPointerDown={press}
            onContextMenu={(e) => e.preventDefault()}
          >
            {waiting ? '按住起飞' : closed ? '接通中…松手就断开' : '按住接通'}
          </button>
        </div>
      </Dock>
    </>
  )
}

const percent = (share: number) => `${Math.round(share * 100)}%`

function BeTheSwitch(p: RoundProps) {
  return (
    <Fly
      {...p}
      flights={EASY}
      henries={470e-6}
      hint={(high) => (high ? '按得太久了。快到上边时就松手，电流会慢慢降下来。' : '松手太久了。往下掉的时候，及时再按住。')}
      note={(share) => `你一共接通了 ${percent(share)} 的时间。这就是第 1 关的占空比，这次是你亲手按出来的。`}
    />
  )
}

function PickTheCoil(p: RoundProps) {
  const [henries, setHenries] = useKept(p.kept, 'henries', 100e-6)
  return (
    <Fly
      {...p}
      flights={PICKY}
      henries={henries}
      hint={(high, step) =>
        henries < 160e-6
          ? '这只线圈太灵敏，手跟不上。换一只电感大一点的。'
          : henries > (step === 0 ? 900e-6 : 420e-6) && !high
            ? '线圈太大，电流升得太慢，跟不上。换一只小一点的。'
            : high
              ? '按得太久了，早一点松手。'
              : '松手太久了，早一点再按住。'
      }
      note={() => `你最后选的是 ${(henries * 1e6).toFixed(0)} µH：够稳，也跟得上。`}
      control={(locked) => (
        <Slider
          compact
          disabled={locked}
          label="电感量"
          hint="线圈有多“不爱变”。起飞前选好"
          unit="µH"
          value={henries}
          onChange={setHenries}
          min={47e-6}
          max={2.2e-3}
          log
          format={(v) => (v * 1e6 >= 1000 ? String(Math.round(v * 1e5) * 10) : (v * 1e6).toFixed(0))}
        />
      )}
    />
  )
}

const ROUNDS: Round[] = [
  {
    id: 'switch',
    name: '当开关',
    goals: ['按住升高，松开下降，穿过通道', '通道变窄了，再飞一趟'],
    View: BeTheSwitch,
    won: {
      title: '电流有惯性',
      text: '开关一断，气球没有马上掉下来。线圈里的电流不会突变，只会慢慢升、慢慢降。',
    },
  },
  {
    id: 'coil',
    name: '换线圈',
    goals: ['电流跳得太快。换只线圈，再穿过窄道', '前面有一段急升，太稳的线圈跟不上'],
    View: PickTheCoil,
    won: {
      title: '大线圈稳，小线圈快',
      text: '电感量越大，电流变得越慢，起伏越小；太大了，又跟不上变化。',
    },
  },
  {
    id: 'path',
    name: '留条路',
    goals: ['按一下，看看断开时会怎样', '换了新开关。放一个单向阀，给电流留条路'],
    View: FindThePath,
    won: {
      title: '断开时，要给电流留条路',
      text: '开关断了，线圈里的电流还要继续走。有路，它就转着圈慢慢降；没有路，它就硬挤过开关，把开关打坏。',
      terms: '这条路叫“续流”回路，这个单向阀就是二极管。',
    },
  },
]

export default function BalloonGame({ onComplete }: GameProps) {
  return <Game title="电感与续流" rounds={ROUNDS} onComplete={onComplete} />
}
