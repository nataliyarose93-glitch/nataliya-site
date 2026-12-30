import { useEffect, useRef, useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { useSize, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Slider } from '../kit/Slider'
import { Section } from './art'
import { layout } from './layout'
import { Order } from './Order'
import { RATIO, REQUIRED_MM, type Layer } from './physics'
import { GAPS, inspect, layers, measure, plain, type Design, type Fault, type Task } from './tasks'

export type Why = Record<Exclude<Fault, 'slim'>, { title: string; hint: string }>
type Props = RoundProps & { tasks: Task[]; why: Why; note: (design: Design, task: Task) => string }

/** Seconds per check, and how long a fault or a success stays on screen. */
const CHECK = 0.45
const LINGER = 1

/** `kept` stores numbers, so an order becomes bits behind a leading one. */
const pack = (order: Layer[]) => parseInt(`1${order.map((l) => (l === 'p' ? 0 : 1)).join('')}`, 2)
const unpack = (n: number) => layers([...n.toString(2).slice(1)].map((b) => (b === '0' ? 'p' : 's')).join(''))

/** Every round is the same workbench: change the part, then send it to be checked. */
export function Bench(props: Props) {
  return <Job key={props.step} {...props} />
}

function Job({ step, nextStep, win, fail, live, kept, tasks, why, note }: Props) {
  const task = tasks[step]
  const key = (name: string) => `${step}-${name}`
  const [design, setDesign] = useState<Design>(() => {
    const order = kept.get(key('order'))
    return {
      order: order ? unpack(order) : task.start.order,
      paper: kept.get(key('paper')) ?? task.start.paper,
      gap: kept.get(key('gap')) ?? task.start.gap,
    }
  })
  const change = (part: Partial<Design>) => {
    const next = { ...design, ...part }
    kept.set(key('order'), pack(next.order))
    kept.set(key('paper'), next.paper)
    kept.set(key('gap'), next.gap)
    setDesign(next)
  }
  const [going, setGoing] = useState(false)
  /** What the last check said, when it sent the part back without a loss. */
  const [last, setLast] = useState<string>()
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const dock = useRef<HTMLDivElement>(null)

  // The controls of the last step are gone, or were locked for the check, and the keyboard focus with them.
  useEffect(() => {
    if ((step > 0 || last) && !going && document.activeElement === document.body) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [step, last, going])

  const m = measure(design)
  const checks = inspect(design, task)
  const s = useSim(
    live && going,
    () => ({ t: 0, done: 0, fault: undefined as Fault | undefined, party: false, after: 0 }),
    (s, dt) => {
      if (s.fault || s.party) {
        s.after += dt
        if (s.after < LINGER) return
        if (s.fault === 'slim') {
          Object.assign(s, { t: 0, done: 0, fault: undefined, after: 0 })
          setLast(`${REQUIRED_MM} mm 刚好压线，要留余量`)
          return setGoing(false)
        }
        if (s.fault) return fail(why[s.fault])
        return step === tasks.length - 1 ? win(note(design, task)) : nextStep()
      }
      s.t += dt
      if (s.t < (s.done + 1) * CHECK) return
      s.fault = checks[s.done].fault
      s.done++
      s.party = !s.fault && s.done === checks.length
    },
  )

  const start = () => {
    setLast(undefined)
    setGoing(true)
  }
  const has = (c: Task['controls'][number]) => task.controls.includes(c)
  const turns = design.order.length / 2
  const L = layout(width, height)
  const { leak } = task
  const thin = checks[0].fault !== undefined
  const said = { ready: last ?? '变压器切开看：里面一层一层', party: '这几项都过了', test: '检查中' }[s.party ? 'party' : going ? 'test' : 'ready']
  return (
    <>
      <Stage wide>
        <div className="g-scope sand-scene" ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-order={design.order.join('')} data-fault={s.fault ?? ''}
              aria-label={`绕组 ${turns} 比 ${turns} 层，厚 ${m.depth.toFixed(1)} 毫米，绝缘 ${design.paper.toFixed(1)} 毫米${thin ? '，没留够余量' : ''}，发热 ${m.heat.toFixed(1)} 瓦`}>
              <Section L={L} coil={m.coil} core={m.core} paper={design.paper} gap={design.gap}
                mood={s.fault === 'slim' ? 'worried' : s.fault ? 'dead' : s.party ? 'happy' : checks.some((c) => c.fault) ? 'worried' : 'happy'}
                spark={s.fault === 'thin'} smoke={s.fault === 'beside' ? 'gap' : s.fault === 'copper' ? 'copper' : s.fault === 'core' || s.fault === 'saturated' ? 'core' : undefined} />
            </svg>
          ) : null}
          <span className="g-plot-title sand-title">
            {said}
            {going ? checks.map((c, i) => <i key={c.name} className={i >= s.done ? '' : c.fault ? 'is-bad' : 'is-ok'}>{`${c.name}${i >= s.done ? '' : c.fault ? ' ✗' : ' ✓'}`}</i>) : null}
          </span>
        </div>
      </Stage>
      <Dock>
        <div className="sand-meters">
          {task.heat !== undefined ? (
            <Meter label="发热" value={m.heat} max={task.heat * 1.7} text={`${m.heat.toFixed(1)} W`} goal={[0, task.heat]}
              goalText={leak ? `最多 ${task.heat} W` : `磁芯 ${m.core.toFixed(1)} + 铜 ${m.coil.copper.toFixed(1)}，最多 ${task.heat} W`} />
          ) : null}
          {leak ? <Meter label="漏感" value={m.leak} max={14} text={`${m.leak.toFixed(1)} µH`} goal={leak} goalText={`要 ${leak[0]} 到 ${leak[1]} µH`} /> : null}
          {task.magnetizing ? (
            <Meter label="原边电感" value={m.magnetizing} max={260} text={`${m.magnetizing.toFixed(0)} µH`} goal={task.magnetizing} goalText={`要 ${task.magnetizing[0]} 到 ${task.magnetizing[1]} µH`} />
          ) : null}
        </div>
        <div className="g-dock-row" ref={dock} onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && !going && start()}>
          <div className="g-sliders">
            {has('order') ? <Order value={design.order} onChange={(order) => change({ order })} disabled={going} /> : null}
            {has('turns') ? (
              <Slider label="副边绕几圈" hint={`原边总是 ${RATIO} 倍，现在 ${turns * RATIO} 圈`} unit="圈" value={turns} min={1} max={4} disabled={going}
                onChange={(n) => change({ order: plain(Math.round(n)), gap: GAPS[Math.round(n)] })} />
            ) : null}
            {has('gap') ? (
              <Slider label="中柱的缝" hint="缝越宽，原边电感越小" unit="mm" value={design.gap} min={0.3} max={3} step={0.1} format={(v) => v.toFixed(1)} disabled={going} onChange={(gap) => change({ gap })} />
            ) : null}
            {has('paper') ? (
              <Slider compact label="层间绝缘多厚" hint={`本例至少 ${REQUIRED_MM} mm，还要留余量`} unit="mm" value={design.paper} min={0.1} max={1.2} step={0.1} format={(v) => v.toFixed(1)} disabled={going}
                onChange={(paper) => change({ paper: Math.round(paper * 10) / 10 })} />
            ) : null}
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going}>送检</button>
        </div>
      </Dock>
    </>
  )
}
