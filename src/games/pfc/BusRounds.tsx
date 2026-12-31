import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Mood } from '../how-smps-works/art'
import { Brief, type Change } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept, useReducedMotion, useSim } from '../kit/hooks'
import { Scope, type Lane } from '../kit/Scope'
import { Slider } from '../kit/Slider'
import { usePlayhead } from '../kit/usePlayhead'
import { useTrial } from '../kit/useTrial'
import { Bench } from './Bench'
import {
  averagesAt, delivered, DOUBLED, EVENTS, HIGHEST, LOWEST, MAINS, momentAt, runOf, SOCKET, SPAN, STEADY, unsteadyOf,
  type Event, type Run,
} from './physics'

/** Seconds of play per half cycle. */
const SLOW = 1
const DOTS = 3
/** Mains volts drawn as high as one ampere of current. */
const VOLTS_PER_AMP = 9
const kw = (watts: number) => `${(watts / 1000).toFixed(1)}\u00a0kW`
const amp = (a: number) => `${a.toFixed(1)}\u00a0A`

const isLoad = (e: Event) => e.watts[0] !== e.watts[1]

function whyNot(event: Event, amps: number, run: Run): Failure | undefined {
  const why = unsteadyOf(run)
  if (!why) return
  const [mains, watts] = [event.mains[1], event.watts[1]]
  const sum = `${mains} V × ${amp(amps)}，扣掉损耗，送进来 ${kw(delivered(mains, amps))}，用掉 ${kw(watts)}。`
  const more = isLoad(event) ? '把输入电流调大。' : '电网电压低了，要同样的功率，电流就得更大。'
  if (why === 'empty')
    return { title: '母线掉到 350 V，停机了', hint: `${sum}差的全靠电容垫，垫不住了。${more}停机以后，母线上还有 350 V，碰到照样致命。` }
  if (why === 'falling')
    return { title: '母线还在往下掉', hint: `${sum}差的靠电容垫，再过一会儿就要停机。${more}停机后，母线上照样有致命的电。` }
  if (why === 'full')
    return { title: '母线冲到 450 V 了', hint: `${sum}用不完的全堆在电容里。真的电源更早就要停机保护，不然电容会爆裂，喷出滚烫的液体。断电后，它还存着致命的电。` }
  return { title: '母线还在往上涨', hint: `${sum}用不完的堆在电容里，再涨下去，真的电容会爆裂。把输入电流调小。` }
}

type SceneProps = {
  event: Event
  run: Run
  live: boolean
  /** How far the picture has been drawn, in half cycles. */
  shown?: number
  /** Not there yet: the old picture stands still. */
  waiting?: boolean
  ghost?: Run
  /** Plays only up to here. */
  until?: number
  note: ReactNode
  busNote: ReactNode
  foot: string
}

/** The circuit and the mains cycles around the event, at the same moment. */
function Scene({ event, run, live, shown, waiting = false, ghost, until = SPAN, note, busNote, foot }: SceneProps) {
  const drawing = shown !== undefined
  const head = usePlayhead(live && !waiting && !drawing, until, until * SLOW)
  // A card tells how it ended, so the circuit shows the end.
  const at = drawing ? shown : live ? Math.min(head.at, until) : until
  const end = drawing ? shown : until
  const moment = momentAt(run, at)
  const stopped = run.stop !== undefined && at >= run.stop.at
  const flows = averagesAt(moment)
  const filling = flows.capacitor > 0
  const state = waiting ? '换了条件，还没开始'
    : stopped ? `停机了，母线上还有 ${run.stop!.volts} V`
    : filling ? '这一刻进来的多：电容在充'
    : '这一刻进来的少：电容在放'
  const steady = moment.bus > STEADY[0] && moment.bus < STEADY[1]
  const mood: Mood = waiting || stopped ? 'sleepy' : steady ? 'happy' : 'worried'

  const { lanes, columns } = useMemo(() => {
    const seen = run.moments.filter((m) => m.t <= end + 1e-9)
    const columns: { from: number; to: number }[] = []
    if (!waiting)
      for (const m of seen) {
        if (averagesAt(m).capacitor <= 0) continue
        const last = columns[columns.length - 1]
        if (last && m.t - last.to < 0.03) last.to = m.t
        else columns.push({ from: m.t, to: m.t })
      }
    const path = (r: Run, y: (v: number) => number, px: (t: number) => number, key: 'volts' | 'amps' | 'bus', until: number) =>
      r.moments.filter((m) => m.t <= until + 1e-9)
        .map((m, i) => `${i ? 'L' : 'M'}${px(m.t).toFixed(1)} ${y(key === 'amps' ? m.amps * VOLTS_PER_AMP : m[key]).toFixed(1)}`).join('')
    const mark = (px: (t: number) => number, top: number, bottom: number) =>
      waiting || end < event.at ? null : <path className="pfc-event" d={`M${px(event.at)} ${top}V${bottom}`} />
    const lanes: Lane[] = [
      {
        id: 'mains', no: 1, title: <>电压 <b className="pfc-violet">电流</b></>, note, share: 1, y: [-345, 345], traces: [],
        draw: (px, py) => (
          <>
            <path className="pfc-base" d={`M${px(0)} ${py(0)}H${px(SPAN)}`} />
            {ghost ? (
              <>
                {waiting ? <path className="pfc-volts" d={path(ghost, py, px, 'volts', SPAN)} /> : null}
                <path className={waiting ? 'pfc-current' : 'pfc-old'} d={path(ghost, py, px, 'amps', SPAN)} />
              </>
            ) : null}
            {waiting ? null : (
              <>
                <path className="pfc-volts" d={path(run, py, px, 'volts', end)} />
                <path className="pfc-current" d={path(run, py, px, 'amps', end)} />
              </>
            )}
            {mark(px, py(345), py(-345))}
          </>
        ),
      },
      {
        id: 'bus', no: 3, title: '母线电压', note: busNote, share: 1.25, y: [338, 462], traces: [],
        bands: [{ from: STEADY[0], to: STEADY[1] }],
        draw: (px, py) => (
          <>
            {[HIGHEST, LOWEST].map((v) => (
              <g key={v}>
                <path className="pfc-limit" d={`M${px(0)} ${py(v)}H${px(SPAN)}`} />
                <text className="s-text" x={v === HIGHEST ? px(SPAN) - 2 : px(0) + 2} y={v === HIGHEST ? py(v) + 13 : py(v) - 4} textAnchor={v === HIGHEST ? 'end' : 'start'}>本例{v === HIGHEST ? '最高' : '最低'} {v} V</text>
              </g>
            ))}
            <text className="s-text is-limit" x={px(SPAN) - 2} y={py(STEADY[0]) + 13} textAnchor="end">本例 {STEADY[0]} 到 {STEADY[1]} V</text>
            {ghost ? <path className={waiting ? 'pfc-bus' : 'pfc-old'} d={path(ghost, py, px, 'bus', SPAN)} /> : null}
            {waiting ? null : <path className="pfc-bus" d={path(run, py, px, 'bus', end)} />}
            {mark(px, py(462), py(STEADY[0]))}
            {waiting || end < event.at ? null : (
              <text className="s-text is-event" x={px(event.at) + 5} y={py(HIGHEST) + 13}>
                {isLoad(event) ? `用电 ${event.watts[1] > event.watts[0] ? '↑' : '↓'} ${kw(event.watts[1])}` : `电网 ↓ ${event.mains[1]} V`}
              </text>
            )}
            {run.stop && !waiting && run.stop.at <= end ? (
              <path className="pfc-stop" d={`M${px(run.stop.at) - 6} ${py(run.stop.volts) - 6}l12 12m0 -12l-12 12`} />
            ) : null}
          </>
        ),
      },
    ]
    return { lanes, columns }
  }, [run, ghost, event, waiting, end, note, busNote])

  return (
    <div className="g-stage pfc-stage">
      <Bench
        state={state}
        head={waiting || drawing ? undefined : head}
        colours="蓝、绿只表示电容充和放"
        now={waiting || stopped ? undefined : { amps: flows, charge: at * DOTS, tone: filling ? 'on' : 'off' }}
        gate={waiting || stopped ? 'open' : 'both'}
        mood={mood}
        read={{
          mains: `${moment.t >= event.at && !waiting ? event.mains[1] : event.mains[0]}\u00a0V`,
          coil: waiting ? undefined : amp(Math.abs(moment.amps)),
          bus: waiting ? undefined : `${Math.round(moment.bus)}\u00a0V`,
          load: kw(waiting ? event.watts[0] : stopped ? 0 : moment.watts),
        }}
      />
      <Scope
        span={SPAN}
        lanes={lanes}
        columns={columns}
        playhead={waiting ? undefined : { ...head, at }}
        flag={{ text: stopped ? '停' : filling ? '充' : '放', tone: filling && !stopped ? 'on' : 'off' }}
        dot={{ lane: 'bus', value: moment.bus }}
        summary={waiting ? '上次的波形' : `${state}，母线 ${Math.round(moment.bus)} 伏`}
        foot={foot}
        faded={waiting}
      />
    </div>
  )
}

const Current = ({ amps, onChange, disabled, hint }: { amps: number; onChange: (v: number) => void; disabled?: boolean; hint?: string }) => (
  <Slider
    label="输入电流"
    hint={hint}
    unit="A"
    value={amps}
    onChange={onChange}
    min={0}
    max={SOCKET}
    step={0.2}
    format={(v) => v.toFixed(1)}
    disabled={disabled}
    compact
  />
)

const onEnter = (act: () => void, off: boolean) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !off) act()
}

/** The button or question just answered is gone, so hand the keyboard on to what replaced it. */
function useHandOver(stage: number | string, atOnce = false) {
  const dock = useRef<HTMLDivElement>(null)
  const last = useRef<number | string | undefined>(atOnce ? undefined : stage)
  useEffect(() => {
    if (last.current === stage) return
    last.current = stage
    // While the picture is being drawn nothing can be used, but the keys must not reach the page.
    const control = dock.current?.querySelector<HTMLElement>('[data-main-control]:not(:disabled)')
    ;(control ?? dock.current)?.focus({ preventScroll: true })
  }, [stage])
  return dock
}

/** Draws the picture once, from `from` on. Without motion it is complete at once. */
function useDrawing(running: boolean, from: number, seconds: number, onEnd: () => void) {
  const still = useReducedMotion()
  const { t } = useSim(running, () => ({ t: 0 }), (s, dt) => {
    s.t += dt
    if (s.t < seconds) return
    s.t = 0
    onEnd()
  })
  return !running ? undefined : still ? SPAN : Math.min(SPAN, from + ((SPAN - from) * t) / (seconds - PAUSE))
}
/** The finished picture stays for a moment before anything is said about it. */
const PAUSE = 0.7

const DOCK_HINT = '形状由控制器捏好了'
const BEFORE_LOAD = Math.round(DOUBLED.amps * 5) / 5

/* —— Round 2: the load doubles. Guess, watch it happen, then bring in what is needed —— */

export function HoldTheBus({ win, fail, live, kept }: RoundProps) {
  const event = DOUBLED
  const [picked, setPicked] = useKept(kept, 'picked', 0)
  const [drawn, setDrawn] = useKept(kept, 'drawn', 0)
  const [amps, setAmps] = useKept(kept, 'amps', BEFORE_LOAD)
  const run = useMemo(() => runOf(event, amps), [event, amps])
  const first = useMemo(() => runOf(event, BEFORE_LOAD), [event])
  const shown = useDrawing(live && picked > 0 && !drawn, event.at, 4, () => setDrawn(1))
  const trial = useTrial(live, 0.9, () => {
    const failure = whyNot(event, amps, run)
    if (failure) return fail(failure)
    win(`220 V × ${amp(amps)}，扣掉损耗，送进 ${kw(delivered(MAINS, amps))}，用掉 ${kw(event.watts[1])}。两边越接近，母线越稳。`)
  })
  const locked = trial.running || !drawn
  const dock = useHandOver(`${picked} ${drawn}`)
  const moved = amps !== BEFORE_LOAD
  const note = useMemo(
    () => (picked === 0 ? <>220 V × {amp(BEFORE_LOAD)}</> : <>220 V × {amp(amps)} → <em>送进 {kw(delivered(MAINS, amps))}</em></>),
    [picked, amps],
  )
  return (
    <>
      <Scene
        event={event}
        run={run}
        live={live}
        shown={shown}
        until={picked ? SPAN : event.at}
        ghost={drawn && moved ? first : undefined}
        note={note}
        busNote={picked ? `用掉 ${kw(event.watts[1])}` : `用掉 ${kw(event.watts[0])}`}
        foot={shown === undefined ? '慢放 100 倍 · 按住波形，停在那一刻' : '慢放'}
      />
      <Dock>
        <div ref={dock} tabIndex={-1} className="pfc-rows">
          {picked === 0 ? (
            <Guess no={3} question="合唱一开始，用电翻倍，电流没变。母线会？" options={[{ id: '1', text: '往上升' }, { id: '2', text: '不变' }, { id: '3', text: '往下掉' }]} onPick={(id) => setPicked(Number(id))} />
          ) : (
            <>
              {drawn ? (
                <Verdicts items={[{ no: 3, right: picked === 3, what: '往下掉', why: '用得多，进得少，差的从电容里掏。把输入电流调到母线不再掉。' }]} />
              ) : (
                <p className="pfc-tip">用电从 {kw(event.watts[0])} 跳到 {kw(event.watts[1])}，进来的还是 {kw(event.watts[0])}。看母线怎么走。</p>
              )}
              <div className="g-dock-row" onKeyDown={onEnter(trial.start, locked || !moved)}>
                <Current amps={amps} onChange={setAmps} disabled={locked} hint={DOCK_HINT} />
                <button type="button" className="g-btn" disabled={locked || !moved} onClick={trial.start}>
                  就用它
                </button>
              </div>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

/* —— Round 3: new conditions. Set the current first, and only then see —— */

export function DecideFirst(p: RoundProps) {
  return <Deciding key={p.step} {...p} />
}

function Deciding({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const event = EVENTS[step][first % 2]
  const known = Math.round(event.amps * 5) / 5
  const [amps, setAmps] = useKept(kept, `amps-${step}`, known)
  const [phase, setPhase] = useState<'edit' | 'run' | 'done'>('edit')
  const run = useMemo(() => runOf(event, amps), [event, amps])
  const before = useMemo(() => runOf({ ...event, watts: [event.watts[0], event.watts[0]], mains: [MAINS, MAINS] }, event.amps), [event])
  const failure = whyNot(event, amps, run)
  const shown = useDrawing(live && phase === 'run', 0, 4.5, () => {
    if (failure) return fail(failure)
    setPhase('done')
  })
  const [mains, watts] = [event.mains[1], event.watts[1]]
  const changes: Change[] = isLoad(event)
    ? [{ what: '用电', from: kw(event.watts[0]), to: kw(watts) }]
    : [{ what: '电网', from: String(MAINS), to: `${mains} V` }]
  const dock = useHandOver(phase, step > 0)
  const last = step === EVENTS.length - 1
  const waiting = phase === 'edit' && live
  const note = waiting ? `上次：220 V × ${amp(event.amps)}` : `${mains} V × ${amp(amps)}`
  return (
    <>
      <Scene
        event={event}
        run={run}
        live={live}
        shown={shown}
        waiting={waiting}
        ghost={before}
        note={note}
        busNote={`用掉 ${kw(waiting ? event.watts[0] : watts)}`}
        foot={waiting ? '这是上次的波形 · 开始后才有新的' : shown === undefined ? '慢放 100 倍 · 按住波形，停在那一刻' : '慢放'}
      />
      <Dock>
        <div ref={dock} tabIndex={-1} className="pfc-rows">
          {phase === 'done' ? (
            <div className="g-dock-row">
              <p className="pfc-tip is-why" role="status">
                {isLoad(event)
                  ? `用得少了，进来的也要少。220 V × ${amp(amps)}，扣掉损耗，送进 ${kw(delivered(mains, amps))}，用掉 ${kw(watts)}。两边越接近，母线越稳。`
                  : `电压低了，电流补上。${mains} V × ${amp(amps)}，扣掉损耗，送进 ${kw(delivered(mains, amps))}，用掉 ${kw(watts)}。两边越接近，母线越稳。`}
              </p>
              <button type="button" className="g-btn" data-main-control onClick={() => (last ? win() : nextStep())}>
                {last ? '完成' : '下一个'}
              </button>
            </div>
          ) : (
            <>
              <div className="pfc-plan">
                <Brief changes={changes} />
                <p className="pfc-tip">{isLoad(event) ? '电网还是 220 V。' : `用电还是 ${kw(watts)}。`}先想好电流，再开始。</p>
              </div>
              <div className="g-dock-row" onKeyDown={onEnter(() => setPhase('run'), phase === 'run')}>
                <Current amps={amps} onChange={setAmps} disabled={phase === 'run'} hint={DOCK_HINT} />
                <button type="button" className="g-btn" disabled={phase === 'run'} onClick={() => setPhase('run')}>
                  开始
                </button>
              </div>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}
