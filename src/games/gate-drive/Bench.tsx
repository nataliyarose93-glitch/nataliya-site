import { useEffect, useMemo, useRef, useState } from 'react'
import type { Mood } from '../how-smps-works/art'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Slider } from '../kit/Slider'
import { Tower, Waves } from './art'
import { clock, layout } from './layout'
import { BUS, GATE_LIMIT, RATED } from './physics'
import { DEPTH, GAP, judge, measure, QUIET, RANGE, type Control, type Design, type Loss, type Reading, type Slim, type Task } from './tasks'

export type Why = Record<Loss, { title: string; hint: string }>
type Props = RoundProps & { tasks: Task[]; why: Why; note: (design: Design, task: Task) => string }

/** Seconds for the two handovers in slow motion, and how long the end stays on screen. */
const SHOW = 3.6
const LINGER = 1

/** Every round is the same leg of a bridge: set it up, then run it once in slow motion. */
export function Bench(props: Props) {
  return <Job key={props.step} {...props} />
}

function Job({ step, nextStep, win, fail, live, kept, tasks, why, note }: Props) {
  const task = tasks[step]
  const key = (name: Control) => `${step}-${name}`
  const [design, setDesign] = useState<Design>(() => ({
    ohms: kept.get(key('ohms')) ?? task.start.ohms,
    dead: kept.get(key('dead')) ?? task.start.dead,
    below: kept.get(key('below')) ?? task.start.below,
  }))
  const [going, setGoing] = useState(false)
  /** What the last run said, when it sent the setting back without a loss. */
  const [last, setLast] = useState<string>()
  const change = (name: Control) => (v: number) => {
    kept.set(key(name), v)
    setLast(undefined)
    setDesign({ ...design, [name]: v })
  }
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const dock = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()

  // The controls of the last step are gone, or were locked for the run, and the keyboard focus with them.
  useEffect(() => {
    if ((step > 0 || last) && !going && document.activeElement === document.body) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [step, last, going])

  const { result: r, watts } = useMemo(() => measure(design, task), [design, task])
  const verdict = judge(r, watts, task, design.dead)
  const gap = r.apart * 1e9
  const quiet = task.wake - r.bump
  const depth = r.dip - GATE_LIMIT[0]
  const L = layout(width, height)
  const c = clock(r.at, (task.controls.includes('dead') ? RANGE.dead.max : design.dead) * 1e-9, L.gates.left, L.gates.right)
  const SLIM: Record<Slim, string> = {
    gap: `空档只剩 ${gap.toFixed(0)} ns，要留 ${GAP} ns`,
    high: `尖峰 ${r.peak.toFixed(0)} V，最多 ${task.peak} V`,
    restless: `离醒来线只剩 ${quiet.toFixed(1)} V，要留 ${QUIET} V`,
    deep: `离击穿只剩 ${depth.toFixed(1)} V，要留 ${DEPTH} V`,
  }

  const s = useSim(
    live && going,
    () => ({ p: 0, done: '' as '' | 'loss' | 'party', after: 0 }),
    (s, dt) => {
      if (s.done) {
        s.after += dt
        if (s.after < LINGER) return
        if (s.done === 'loss') return fail(why[verdict.loss!])
        return step === tasks.length - 1 ? win(note(design, task)) : nextStep()
      }
      s.p = still ? 1 : s.p + dt / SHOW
      if (verdict.loss && (s.p >= 1 || c.time(s.p) >= verdict.at)) {
        s.done = 'loss'
        s.p = Math.min(s.p, 1)
        return
      }
      if (s.p < 1) return
      if (verdict.slim) {
        s.p = 0
        setLast(SLIM[verdict.slim])
        return setGoing(false)
      }
      s.p = 1
      s.done = 'party'
    },
  )

  const start = () => {
    setLast(undefined)
    setGoing(true)
  }
  const { loss } = verdict
  const lost = s.done === 'loss'
  const now = going ? (lost && verdict.at < r.end ? verdict.at : c.time(Math.min(0.9999, s.p))) : 0
  const at = r.samples[Math.min(r.samples.length - 1, Math.round(now * 1e9))]
  const mood = (gate: number, second: boolean): Mood => {
    if (lost && (loss !== 'pierced' || second === (at.lower < at.upper))) return 'dead'
    if (s.done === 'party') return 'happy'
    return gate > task.wake ? 'happy' : gate > task.wake - QUIET ? 'worried' : 'sleepy'
  }
  const bang = !lost || loss === 'slow' || loss === 'idle' ? undefined : loss === 'short' || loss === 'woken' ? 'pipe' : loss === 'spike' ? 'upper' : at.lower < at.upper ? 'lower' : 'upper'
  const said = lost ? why[loss!].title : s.done ? '轮流醒，没出事' : going ? '慢动作试机' : last ? `退回：${last}` : L.small ? '' : '两条龙轮流醒，不能一起醒'

  const reading: Record<Reading, [label: string, value: number, max: number, text: string, goal: [number, number], goalText: string]> = {
    peak: ['尖峰', r.peak, RATED * 1.1, `${r.peak.toFixed(0)} V`, [0, task.peak], `最多 ${task.peak} V`],
    heat: ['发热', watts, task.heat * 1.8, `${watts.toFixed(1)} W`, [0, task.heat], `最多 ${task.heat} W`],
    gap: ['都睡着', gap, 200, gap > 0 ? `${gap.toFixed(0)} ns` : '没有', [GAP, 200], `至少 ${GAP} ns`],
    quiet: ['离醒来线', quiet, 6, quiet > 0 ? `${quiet.toFixed(1)} V` : '过线了', [QUIET, 9], `至少 ${QUIET} V`],
    depth: ['离击穿', depth, 6, depth > 0 ? `${depth.toFixed(1)} V` : '过线了', [DEPTH, 9], `至少 ${DEPTH} V`],
  }
  const compact = task.controls.length > 1
  return (
    <>
      <Stage wide>
        <div className={`g-scope${['', '', ' dragon-low', ' dragon-tight'][task.controls.length]}`} ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-loss={loss ?? ''} data-slim={verdict.slim ?? ''} data-end={s.done}
              aria-label={`母线 ${BUS} 伏，尖峰 ${r.peak.toFixed(0)} 伏，发热 ${watts.toFixed(1)} 瓦，${gap > 0 ? `两条龙都睡着的空档 ${gap.toFixed(0)} 纳秒` : '两条龙一起醒着'}，睡着那条的栅极最高 ${r.bump.toFixed(1)} 伏，最低 ${r.dip.toFixed(1)} 伏`}>
              <Tower L={L} upper={mood(at.upper, false)} lower={mood(at.lower, true)} open={[at.upper > task.wake, at.lower > task.wake]} down={at.mid < BUS / 2} heat={watts / task.heat} bang={bang} />
              <Waves L={L} c={c} r={r} wake={task.wake} peak={task.peak} limits={task.gate ?? false} quiet={QUIET} now={going ? now : undefined} />
            </svg>
          ) : null}
          <span className="g-plot-title" aria-live="polite">{said}</span>
        </div>
      </Stage>
      <Dock>
        <div className="dragon-meters">
          {task.meters.map((name) => {
            const [label, value, max, text, goal, goalText] = reading[name]
            return <Meter key={name} label={label} value={value} max={max} text={text} goal={goal} goalText={goalText} />
          })}
        </div>
        <div className="g-dock-row" ref={dock} onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && !going && start()}>
          <div className="g-sliders">
            {task.controls.includes('ohms') ? (
              <Slider compact={compact} label="唤醒的阻力" hint="阻力越大，龙醒得越慢" unit="Ω" value={design.ohms} {...RANGE.ohms} disabled={going} ends={compact ? undefined : ['醒得快', '醒得慢']} onChange={change('ohms')} />
            ) : null}
            {task.controls.includes('dead') ? (
              <Slider compact={compact} label="空档" hint="叫这条睡，到叫那条醒，隔多久" unit="ns" value={design.dead} {...RANGE.dead} disabled={going} ends={compact ? undefined : ['短', '长']} onChange={change('dead')} />
            ) : null}
            {task.controls.includes('below') ? (
              <Slider compact={compact} label="睡着时往下压" hint="把睡着那条的栅极压到零以下" unit="V" value={design.below} {...RANGE.below} disabled={going} format={(v) => (v ? `−${v.toFixed(1)}` : '0')} ends={compact ? undefined : ['不压', '压得深']} onChange={change('below')} />
            ) : null}
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going}>试机</button>
        </div>
      </Dock>
    </>
  )
}
