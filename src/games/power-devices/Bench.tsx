import { useEffect, useMemo, useRef, useState } from 'react'
import type { Mood } from '../how-smps-works/art'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Slider } from '../kit/Slider'
import { Chip, Fall, HeatBar } from './art'
import { layout } from './layout'
import { DEVICES, deadTime, leftAfter, PUSH } from './physics'
import { coins, EMPTY, judge, KINDS, measure, RANGE, SHARE, sizeAt, topVolts, type Design, type Loss, type Slim, type Task } from './tasks'

export type Why = Record<Loss, { title: string; hint: string }>
type Props = RoundProps & { tasks: Task[]; why: Why; note: (design: Design, task: Task) => string }

/** Seconds for the slow-motion part and for warming up, and how long the end stays on screen. */
const FALL = 1.6
const WARM = 1.1
const LINGER = 1
/** Time axis in ns, long enough for the slowest frequency. */
const LONGEST = 260

/** Every round is the same workshop: cut a chip, then try it in the running supply. */
export function Bench(props: Props) {
  return <Job key={props.step} {...props} />
}

function Job({ step, nextStep, win, fail, live, kept, tasks, why, note }: Props) {
  const task = tasks[step]
  const key = (name: string) => `${step}-${name}`
  const [design, setDesign] = useState<Design>(() => ({
    kind: KINDS[kept.get(key('kind')) ?? -1]?.kind ?? task.start.kind,
    milliohms: kept.get(key('milliohms')) ?? task.start.milliohms,
    kHz: kept.get(key('kHz')) ?? task.start.kHz,
  }))
  const [going, setGoing] = useState(false)
  /** What the last run said, when it sent the choice back without a loss. */
  const [last, setLast] = useState<string>()
  const change = (part: Partial<Design>) => {
    const next = { ...design, ...part }
    kept.set(key('kind'), KINDS.findIndex((k) => k.kind === next.kind))
    kept.set(key('milliohms'), next.milliohms)
    kept.set(key('kHz'), next.kHz)
    setLast(undefined)
    setDesign(next)
  }
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const dock = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()

  // The controls of the last step are gone, or were locked for the run, and the keyboard focus with them.
  useEffect(() => {
    if ((step > 0 || last) && !going && document.activeElement === document.body) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [step, last, going])

  const { kind, milliohms, kHz } = design
  const dead = deadTime(kHz * 1e3) * 1e9
  const h = measure(design, task)
  const verdict = judge(design, task, h)
  const points = useMemo(
    () => Array.from({ length: LONGEST + 1 }, (_, ns) => leftAfter(kind, milliohms / 1e3, task.bus, (PUSH * 400) / task.bus, ns * 1e-9) / task.bus),
    [kind, milliohms, task.bus],
  )
  const price = coins(design)
  const size = sizeAt(kHz)
  const SLIM: Record<Slim, string> = {
    tight: '电压刚好放完，死区要留一成余量',
    coins: `一只 ${price} 枚，最多 ${task.coins} 枚`,
    big: `变压器还有 ${Math.round(size * 100)}%，最多 ${Math.round((task.size ?? 1) * 100)}%`,
  }

  const s = useSim(
    live && going,
    () => ({ t: 0, done: '' as '' | 'loss' | 'party', after: 0 }),
    (s, dt) => {
      if (s.done) {
        s.after += dt
        if (s.after < LINGER) return
        if (s.done === 'loss') return fail(why[verdict.loss!])
        return step === tasks.length - 1 ? win(note(design, task)) : nextStep()
      }
      s.t += still ? 9 : dt
      const early = verdict.loss === 'volts' || (verdict.loss === 'hard' && s.t >= FALL)
      if (early || (verdict.loss && s.t >= FALL + WARM)) {
        s.done = 'loss'
        return
      }
      if (s.t < FALL + WARM) return
      if (verdict.slim) {
        s.t = 0
        setLast(SLIM[verdict.slim])
        return setGoing(false)
      }
      s.done = 'party'
    },
  )

  const start = () => {
    setLast(undefined)
    setGoing(true)
  }
  const { loss } = verdict
  const lost = s.done === 'loss'
  // The sweep reaches the closing moment at FALL, whatever the dead time is.
  const now = going ? Math.min(dead * Math.min(1, s.t / FALL) + (s.t > FALL ? 1 : 0), LONGEST) : undefined
  const level = now === undefined || loss === 'volts' ? 1 : now > dead ? 0 : points[Math.round(now)]
  const warm = going ? (h.total / task.heat) * Math.min(1, Math.max(0, s.t - FALL) / WARM) : h.total / task.heat
  const mood: Mood = lost ? 'dead' : s.done ? 'happy' : going ? 'worried' : loss ? 'worried' : 'happy'
  const device = DEVICES[kind]
  const has = (c: Task['controls'][number]) => task.controls.includes(c)
  const compact = task.controls.length > 1
  const L = layout(width, height)
  const said = lost ? why[loss!].title : s.done ? '又凉又稳' : going ? (s.t < FALL ? '慢动作：合上之前先放电' : '看它热不热') : last ? `退回：${last}` : '切一块芯片，装进电源试试'
  const share = topVolts(task.bus) / device.rated
  return (
    <>
      <Stage wide>
        <div className={`g-scope${compact ? ' wafer-tight' : ''}`} ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-loss={loss ?? ''} data-slim={verdict.slim ?? ''} data-end={s.done}
              aria-label={`芯片阻力 ${milliohms} 毫欧，合上时还剩 ${h.left.toFixed(0)} 伏，导通发热 ${h.conduction.toFixed(0)} 瓦，开关发热 ${h.switching.toFixed(0)} 瓦，一只 ${price} 枚金币`}>
              <Chip L={L} kind={kind} name={`${KINDS.find((k) => k.kind === kind)!.name} ${device.rated} V`} milliohms={milliohms} mood={mood} level={level} drain={going && !lost && s.t < FALL} warm={warm} bang={lost && loss !== 'hot'} />
              <Fall L={L} points={points} dead={dead} longest={LONGEST} bus={task.bus} now={now} ok={h.left <= EMPTY} />
              <HeatBar L={L} conduction={h.conduction} switching={h.switching} limit={task.heat} />
            </svg>
          ) : null}
          <span className="g-plot-title" aria-live="polite">{said}</span>
        </div>
      </Stage>
      <Dock>
        <div className="wafer-meters">
          <Meter label="发热" value={h.total} max={task.heat * 1.8} text={`${h.total.toFixed(0)} W`} goal={[0, task.heat]} goalText={`最多 ${task.heat} W`} />
          <Meter label="价钱" value={price} max={task.coins * 1.8} text={`${price} 枚`} goal={[0, task.coins]} goalText={`最多 ${task.coins} 枚`} />
          {task.size ? <Meter label="体积" value={size} max={1.5} text={`${Math.round(size * 100)}%`} goal={[0, task.size]} goalText={`最多 ${Math.round(task.size * 100)}%`} /> : null}
          {has('kind') ? <Meter label="耐压" value={share} max={1.4} text={`${Math.round(share * 100)}%`} goal={[0, SHARE]} goalText={`最多用 ${SHARE * 100}%`} /> : null}
        </div>
        <div className="g-dock-row" ref={dock} onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && !going && start()}>
          <div className="g-sliders">
            {has('kind') ? (
              <div className="wafer-kinds" role="group" aria-label="材料">
                {KINDS.map((k) => (
                  <button key={k.kind} type="button" aria-pressed={k.kind === kind} disabled={going} onClick={() => change({ kind: k.kind })}>
                    {k.name}
                    <small>{DEVICES[k.kind].rated} V</small>
                  </button>
                ))}
              </div>
            ) : null}
            <Slider compact={compact} label="芯片的阻力" hint="芯片越大，阻力越小" unit="mΩ" value={milliohms} {...RANGE.milliohms} disabled={going} ends={compact ? undefined : ['大芯片', '小芯片']} onChange={(v) => change({ milliohms: v })} />
            {has('kHz') ? (
              <Slider compact label="每秒来回" hint="越快，变压器越小" unit="万次" value={kHz} {...RANGE.kHz} disabled={going} format={(v) => String(v / 10)} onChange={(v) => change({ kHz: v })} />
            ) : null}
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going}>试机</button>
        </div>
      </Dock>
    </>
  )
}
