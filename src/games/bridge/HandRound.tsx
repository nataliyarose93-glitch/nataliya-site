import { useEffect, useRef } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { useHold } from '../kit/useHold'
import { Load, Progress, Scene } from './art'
import { layout, type Layout, type Pair } from './layout'
import { conductsTogether } from './physics'

/** Nanoseconds in the bridge per second of play. */
const NS = 200
const RATED = 48
/** Below this the lamp is out. */
const DARK = 23
/** How long each push lasts, and how long the gates then take to shut, in seconds of play. */
const JOBS = [
  { push: 1.05, shut: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6] },
  { push: 0.85, shut: [0.5, 0.95, 0.4, 1.1, 0.65, 0.35, 1, 0.45, 0.8] },
]
/** A finger that taps twice by accident is not a decision. */
const BOUNCE = 0.28
const WINDOW = 4.6

type Span = { pair: Pair; from: number; order?: number; shut?: number }
type Phase = 'idle' | 'push' | 'closing' | 'gap'

const WHY = {
  flood: { title: '上下同时打开，母线短路了', hint: '一边还没关严，另一边就开了，400 V 直接冲到底。真的管子几微秒就会炸裂，碎片和电弧会伤人。看准全关上再按。' },
  dark: { title: '等太久，灯灭了', hint: '两边都关着，就没有能量过去。确认关严以后，别等太久就开另一边。' },
}

/** Round 1: the player is the dead time. The gates shut by themselves; when to open the others is one press. */
export function OpenByHand({ step, nextStep, win, fail, live, misses }: RoundProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const { down, press, button, release } = useHold(live)
  const still = useReducedMotion()
  const { push, shut } = JOBS[step]
  const pace = Math.max(0.7, 1 - misses * 0.1)
  // A tap can start and end between two frames, so presses are counted, not sampled.
  const taps = useRef(0)
  useEffect(() => {
    if (down) taps.current += 1
  }, [down])

  const s = useSim(
    live,
    () => ({ t: 0, phase: 'idle' as Phase, pair: 'b' as Pair, since: 0, flips: 0, volts: 0, level: 0, turn: 0, spans: [] as Span[], waits: [] as number[], party: 0, seen: 0, end: '' as '' | keyof typeof WHY, after: 0 }),
    (s, dt) => {
      const pressed = taps.current > s.seen
      s.seen = taps.current
      if (s.end !== '') {
        s.after += dt
        s.volts = ease(s.volts, 0, dt, 0.2)
        if (s.after > 0.95) fail(WHY[s.end])
        return
      }
      if (s.party > 0) {
        s.party -= dt
        if (s.party > 0) return
        if (step === JOBS.length - 1) return win(`关严以后，你平均多等了 ${Math.round(s.waits.reduce((a, b) => a + b, 0) / s.waits.length)} ns。真机上看不见闸关没关严，所以要多留余量。`)
        Object.assign(s, { phase: 'idle', flips: 0, waits: [], since: 0, spans: [], t: 0, pair: 'b' })
        release()
        return nextStep()
      }
      const d = dt * pace
      const last = s.spans[s.spans.length - 1]
      if (s.phase !== 'idle') {
        s.t += d
        s.since += d
      }
      const time = shut[Math.min(s.flips, shut.length - 1)]
      if (s.phase === 'push' && s.since >= push) {
        Object.assign(s, { phase: 'closing', since: 0 })
        last.order = s.t
      } else if (s.phase === 'closing' && s.since >= time) {
        s.phase = 'gap'
        last.shut = s.t
      }
      if (pressed && !(s.phase === 'push' && s.since < BOUNCE)) {
        // `since` counts from the order to shut, just like the dead time does.
        if (s.phase === 'push' || (s.phase === 'closing' && conductsTogether(s.since, time))) {
          s.spans.push({ pair: s.pair === 'a' ? 'b' : 'a', from: s.t })
          s.end = 'flood'
          return
        }
        if (s.phase === 'gap') {
          s.flips += 1
          s.waits.push((s.since - time) * NS)
        }
        s.pair = s.pair === 'a' ? 'b' : 'a'
        Object.assign(s, { phase: 'push', since: 0 })
        s.spans.push({ pair: s.pair, from: s.t })
        if (s.flips === shut.length) s.party = 1.1
      }
      const flowing = s.phase === 'push' || s.phase === 'closing'
      if (s.phase !== 'idle') s.volts = ease(s.volts, flowing ? RATED : 0, d, flowing ? 0.18 : 1.15)
      if (s.phase === 'gap' && s.volts < DARK) s.end = 'dark'
      const goal = (s.pair === 'a') === (s.phase !== 'gap') ? 1 : 0
      if (s.phase !== 'idle') s.level = ease(s.level, goal, d, s.phase === 'gap' ? 0.7 : 0.08)
      if (flowing && !still) s.turn += (s.pair === 'a' ? 1 : -1) * d * 130
    },
  )

  const L = layout(width, height)
  const joy = s.party > 0
  const time = shut[Math.min(s.flips, shut.length - 1)]
  const open = s.phase === 'push' ? (s.flips === 0 && s.waits.length === 0 ? Math.min(1, s.since / 0.12) : 1) : s.phase === 'closing' ? Math.max(0, 1 - s.since / time) : 0
  const flood = s.end === 'flood'
  const other = flood ? 1 : 0
  const wait = s.waits[s.waits.length - 1]
  const text = flood ? '短路了！' : s.end === 'dark' ? '灯灭了' : joy ? '灯一直亮着！'
    : s.phase === 'idle' ? '水从 400 V 往下流，推着轮子转'
    : s.phase === 'gap' ? '两边都关严了'
    : s.phase === 'closing' ? '正在关…'
    : wait === undefined ? '等这边自己关上' : wait < 45 ? `多等了 ${wait.toFixed(0)} ns，灯很亮` : wait < 110 ? `多等了 ${wait.toFixed(0)} ns，不错` : `多等了 ${wait.toFixed(0)} ns，灯暗了一下`
  return (
    <>
      <Stage wide>
        <div className="g-scope lock-scene is-tap" ref={ref} onPointerDown={press} onContextMenu={(e) => e.preventDefault()}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-phase={s.phase} data-flips={s.flips} data-end={s.end} aria-label={`${text}。已经换了 ${s.flips} 次，共 ${shut.length} 次，灯 ${s.volts.toFixed(0)} 伏`}>
              <Scene L={L} a={s.pair === 'a' ? open : other} b={s.pair === 'b' ? open : other} push={open > 0 ? s.pair : undefined} level={s.level} turn={s.turn} flood={flood} shut={s.phase === 'gap'}>
                <Load L={L} kind="lamp" volts={s.volts} glow={(s.volts / RATED) ** 2} ring={joy ? 1 : s.flips / shut.length} good={s.volts > 40 && s.end === ''}
                  mood={flood ? 'dead' : s.volts < DARK + 4 ? 'sleepy' : s.volts < 38 ? 'worried' : 'happy'} />
              </Scene>
              <Lanes L={L} spans={s.spans} now={s.t} flood={flood} />
              {step > 0 || s.flips > 0 ? <Progress x={L.w - 62} y={13} share={s.flips / shut.length} /> : null}
            </svg>
          ) : null}
          <span className="g-plot-title">{text}</span>
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row">
          <button ref={button} type="button" data-main-control className="g-btn lock-press" onPointerDown={press} onContextMenu={(e) => e.preventDefault()}>
            {s.phase === 'idle' ? '开闸' : '开另一边'}
          </button>
        </div>
      </Dock>
    </>
  )
}

/** Upper and lower gate of the left lock over time. They must never be open together. */
function Lanes({ L, spans, now, flood }: { L: Layout; spans: Span[]; now: number; flood: boolean }) {
  const { left, right, top, bottom } = L.strip
  const from = left + 38
  const head = L.small ? 16 : 40
  const start = Math.max(0, now - WINDOW * 0.86)
  const x = (t: number) => Math.max(from, from + ((t - start) / WINDOW) * (right - from))
  const room = bottom - top - head
  const h = Math.min(L.small ? 56 : 96, room / 2 - 6)
  const y = { a: top + head, b: top + head + h + 10 }
  return (
    <g>
      <text className="lock-note is-quiet" x={from} y={top + head - 6}>左边这一路，上闸和下闸</text>
      {(['a', 'b'] as const).map((p) => (
        <g key={p}>
          <rect x={from} y={y[p]} width={right - from} height={h} rx="4" className="lock-lane" />
          <text className="lock-tick is-strong" x={from - 5} y={y[p] + h / 2 + 5} textAnchor="end">{p === 'a' ? '上闸' : '下闸'}</text>
        </g>
      ))}
      {spans.map((s, i) => {
        const end = s.shut ?? now
        if (end < start) return null
        const order = s.order ?? end
        // A gate that is still moving is drawn as far as it has come.
        const next = spans[i + 1]
        const gap = s.shut === undefined ? 0 : (next?.from ?? now) - s.shut
        return (
          <g key={`${s.pair}${s.from}`}>
            <path className="lock-bar" d={`M${x(s.from)} ${y[s.pair]}H${x(order)}${s.order === undefined ? '' : `L${x(end)} ${y[s.pair] + h * (s.shut === undefined ? 0.6 : 1)}`}V${y[s.pair] + h}H${x(s.from)}Z`} />
            {gap > 0 ? (
              <>
                <rect x={x(s.shut!)} y={y.a} width={x(s.shut! + gap) - x(s.shut!)} height={y.b + h - y.a} fill="var(--g-ok-fill)" opacity="0.32" />
              </>
            ) : null}
          </g>
        )
      })}
      {flood && spans.length > 1 ? <rect x={x(spans[spans.length - 1].from) - 5} y={y.a - 3} width="12" height={y.b + h - y.a + 6} rx="4" className="lock-clash" /> : null}
    </g>
  )
}
