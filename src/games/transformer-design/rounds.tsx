import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept, useSim } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Order } from './Order'
import { DESIGN_MM, RATIO, REQUIRED_MM, type Layer } from './physics'
import { Scene } from './Scene'
import {
  COOL_JOB, GAP_JOB, GAP_RANGE, GAPS, inspect, LAST_JOBS, layers, LEAK_JOB, leakGoal, measure, NAMES, PAPER_JOB, PAPER_RANGE, plain,
  TANK_SLACK, TANK_UH, TURNS_JOB, TURNS_RANGE, turnsOf, type Design, type Fault, type Job, type Task,
} from './tasks'

/* —— What goes wrong —— */

const AGES = '真机长期这么烫，绝缘会变脆，400 V 就可能窜到输出上。'
const TANK_GOAL = `${TANK_UH - TANK_SLACK} 到 ${TANK_UH + TANK_SLACK} µH`

function failureOf(fault: Exclude<Fault, 'slim'>, design: Design, task: Task, byTurns?: boolean): Failure {
  const m = measure(design)
  const heat = `发热 ${m.heat.toFixed(1)} W，本例最多 ${task.heat} W。`
  const sum = `漏感 ${m.leak.toFixed(1)} µH，加上外面的 ${task.outside}，一共 ${(m.leak + (task.outside ?? 0)).toFixed(1)} µH，本例要 ${TANK_GOAL}。`
  const off = `谐振点一偏，真机的开关频率就得跟着改，${fault === 'leakHigh' ? '停电时要降得更低。碰到最低频率，输出就撑不住了。' : '离危险区的余量会变少。'}`
  const hill = task.hill ?? 0
  switch (fault) {
    case 'thin':
      return { title: '绝缘不够，直接出局', hint: `原边接着 400 V，副边是人会碰到的 48 V。绝缘一旦击穿，400 V 就窜到输出上，能电死人。本例至少要 ${REQUIRED_MM} mm，还得留余量。先垫够，再谈别的。` }
    case 'full':
      return { title: '塞不进去，磁芯合不上', hint: `原边和副边挨着 ${m.meets} 处，每一处都要多垫一层绝缘。让它们少挨几处。绝缘可以不加那么厚，但本例至少要垫 ${DESIGN_MM} mm。` }
    case 'saturated':
      return { title: '磁芯饱和，电流冲上去了', hint: '圈数太少，每一圈分到的电压太高，磁芯装不下。多绕一圈。真的电路里，开关管会当场炸裂，碎片会伤人。' }
    case 'core':
      return { title: '磁芯太烫了', hint: `${heat}圈数少，磁芯里的磁场来回晃得厉害。多绕一圈。${AGES}` }
    case 'copper':
      return byTurns
        ? { title: '铜太烫了', hint: `${heat}圈数一多，铜变长变薄，挤在绕组里的磁场也更强，铜箔里会转起涡流。少绕一圈。${AGES}` }
        : { title: '铜太烫了', hint: `${heat}山有 ${m.top} 层高，最亮的那层正挨着山顶。把原边和副边错开，让山矮下来。${AGES}` }
    case 'beside':
      return { title: '铜箔挨着缝，会局部烧坏', hint: '中柱的缝会漏出磁场，在旁边整片的铜箔里转起涡流，那一块烫得多，能把绝缘烤坏。绝缘坏了，400 V 就可能窜到输出上。让原边靠着中柱：它是细线拧的，涡流小得多。' }
    case 'gapSmall':
      return { title: '留在左边的电流太小', hint: `断开时只剩 ${m.left.toFixed(1)} A。第 9 关里，快到危险区时要剩约 5 A，电压才拉得到 0，本例加上余量要 ${task.left?.[0]} A。不够，开关就会带着电压接通，又热又吵，管子容易坏。把缝加宽。` }
    case 'gapLarge':
      return { title: '留在左边的电流太大', hint: `断开时还剩 ${m.left.toFixed(1)} A，本例最多 ${task.left?.[1]} A。缝太宽，不干活的电流在原边来回跑，白白发热。把缝收窄一点。` }
    case 'leakLow':
      return {
        title: '漏感不够',
        hint: `${sum}${m.top < hill ? `山只有 ${m.top} 层高，要 ${hill} 层：让同一边多连着排几层。` : `最高的山够 ${hill} 层了，可旁边的山太矮。让矮的那座也高一点。`}${off}`,
      }
    case 'leakHigh':
      return {
        title: '漏感太大',
        hint: `${sum}${m.top > hill ? `山有 ${m.top} 层高，要 ${hill} 层：再错开一点。` : design.paper > DESIGN_MM + 1e-9 ? `山的高度对了，可是绝缘垫得太厚，山变宽了。垫薄一点，但本例至少要 ${DESIGN_MM} mm。` : `山的高度对了，可是太宽。换一种也是 ${hill} 层高的排法。`}${off}`,
      }
  }
}

/* —— Sending the part in —— */

/** Seconds per check, and how long a fault or a success stays on screen. */
const CHECK = 0.5
const LINGER = 1.3

type Ends = { win: () => void; fail: (failure: Failure) => void; byTurns?: boolean }

/** The player commits, and the checks come one after the other. The first fault ends it. */
function useInspection(live: boolean, design: Design, task: Task, { win, fail, byTurns }: Ends) {
  const [going, setGoing] = useState(false)
  /** What the last check said, when it sent the part back without a loss. */
  const [said, setSaid] = useState<string>()
  const checks = inspect(design, task)
  const s = useSim(live && going, () => ({ t: 0, done: 0, fault: undefined as Fault | undefined, party: false, after: 0 }), (s, dt) => {
    if (s.fault || s.party) {
      s.after += dt
      if (s.after < LINGER) return
      const { fault } = s
      Object.assign(s, { t: 0, done: 0, fault: undefined, party: false, after: 0 })
      setGoing(false)
      if (fault === 'slim') return setSaid(`${REQUIRED_MM} mm 刚好压线，要留余量`)
      return fault ? fail(failureOf(fault, design, task, byTurns)) : win()
    }
    s.t += dt
    if (s.t < (s.done + 1) * CHECK) return
    s.fault = checks[s.done].fault
    s.done++
    s.party = !s.fault && s.done === checks.length
  })
  return {
    going,
    said,
    checking: going ? { checks, done: s.done, fault: s.fault, party: s.party } : undefined,
    start: () => {
      setSaid(undefined)
      setGoing(true)
    },
  }
}
type Inspection = ReturnType<typeof useInspection>

/** When `stage` changes, the button just pressed is gone. This hands the keyboard on to what replaced it. */
function useHandOn(dock: RefObject<HTMLElement | null>, stage: string) {
  const before = useRef(stage)
  useEffect(() => {
    if (before.current === stage) return
    before.current = stage
    dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [dock, stage])
}

/** The controls and the button that sends the part in. Enter on a slider does the same. */
function Commit({ inspection: { going, start }, locked, children }: { inspection: Inspection; locked?: boolean; children: ReactNode }) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !going && !locked) start()
  }
  return (
    <div className="g-dock-row" onKeyDown={onKeyDown}>
      <div className="g-sliders sand-controls">{children}</div>
      {locked ? null : <button type="button" className="g-btn" onClick={start} disabled={going}>送检</button>}
    </div>
  )
}

/* —— Settings that survive a retry —— */

/** `kept` stores numbers, so an order becomes bits behind a leading one. */
const pack = (order: Layer[]) => parseInt(`1${order.map((l) => (l === 'p' ? 0 : 1)).join('')}`, 2)
const unpack = (n: number) => layers([...n.toString(2).slice(1)].map((b) => (b === '0' ? 'p' : 's')).join(''))

/** A design that stays the same object until it changes. */
function useDesign(kept: Map<string, number>, key: string, start: Design) {
  const [design, setDesign] = useState<Design>(() => {
    const order = kept.get(`${key}-order`)
    return { order: order ? unpack(order) : start.order, paper: kept.get(`${key}-paper`) ?? start.paper, gap: kept.get(`${key}-gap`) ?? start.gap }
  })
  const change = (part: Partial<Design>) => {
    const next = { ...design, ...part }
    keep(kept, key, next)
    setDesign(next)
  }
  return [design, change] as const
}
function keep(kept: Map<string, number>, key: string, { order, paper, gap }: Design) {
  kept.set(`${key}-order`, pack(order))
  kept.set(`${key}-paper`, paper)
  kept.set(`${key}-gap`, gap)
}
function recall(kept: Map<string, number>, key: string): Design | undefined {
  const order = kept.get(`${key}-order`)
  return order ? { order: unpack(order), paper: kept.get(`${key}-paper`)!, gap: kept.get(`${key}-gap`)! } : undefined
}

/* —— Guess, watch, then use it —— */

type Ask = {
  no: number
  question: string
  options: string[]
  right: number
  /** What to do so that the answer shows. */
  todo: string
  what: string
  why: string
  /** The answer is on screen. */
  shown: (d: Design) => boolean
}

type ControlProps = { design: Design; change: (part: Partial<Design>) => void; disabled: boolean; todo?: string; seen: boolean }
type Play = {
  job: Job
  ask: Ask
  waves: 'core' | 'winding'
  meters: { heat?: boolean; left?: boolean; leak?: boolean }
  controls: (p: ControlProps) => ReactNode
  note?: (d: Design) => string
  byTurns?: boolean
}

/** One tap, then the control unlocks and the picture answers. Only then can the part be sent in. */
function Step({ play, step, last, nextStep, win, fail, live, kept }: RoundProps & { play: Play; last: boolean }) {
  const { job, ask } = play
  const [design, setDesign] = useDesign(kept, `${step}`, job.start)
  const [guess, setGuess] = useKept(kept, `${step}-guess`, -1)
  const [seen, setSeen] = useKept(kept, `${step}-seen`, 0)
  const guessed = guess >= 0
  const inspection = useInspection(live, design, job.task, { win: () => (last ? win(play.note?.(design)) : nextStep()), fail, byTurns: play.byTurns })
  const dock = useRef<HTMLDivElement>(null)
  useHandOn(dock, guessed ? 'play' : 'guess')
  // The controls were locked for the check, and the focus went with them.
  useEffect(() => {
    if (inspection.said) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [inspection.said])
  const change = (part: Partial<Design>) => {
    setDesign(part)
    if (ask.shown({ ...design, ...part })) setSeen(1)
  }
  return (
    <>
      <Scene design={design} task={job.task} live={live} waves={play.waves} checking={inspection.checking} said={inspection.said} show={play.meters} />
      <Dock>
        <div ref={dock} className="sand-dock">
          {!guessed ? (
            <Guess no={ask.no} question={ask.question} options={ask.options.map((text, i) => ({ id: String(i), text }))} onPick={(id) => setGuess(Number(id))} />
          ) : (
            <>
              <Commit inspection={inspection} locked={!seen}>
                {play.controls({ design, change, disabled: inspection.going, todo: seen ? undefined : ask.todo, seen: Boolean(seen) })}
              </Commit>
              {seen ? <Verdicts items={[{ no: ask.no, right: guess === ask.right, what: ask.what, why: ask.why }]} /> : null}
            </>
          )}
        </div>
      </Dock>
    </>
  )
}
/** Every step has its own design, so nothing of the last one stays behind. */
const Steps = ({ plays, ...p }: RoundProps & { plays: Play[] }) => <Step key={p.step} {...p} play={plays[p.step]} last={p.step === plays.length - 1} />

const orderControl = ({ design, change, disabled, todo }: ControlProps) => <Order value={design.order} onChange={(order) => change({ order })} disabled={disabled} todo={todo} />
const Paper = ({ design, change, disabled, todo }: Omit<ControlProps, 'seen'>) => (
  <Slider compact label={todo ?? '层间绝缘多厚'} hint={`本例至少 ${REQUIRED_MM} mm，还要留余量`} unit="mm" {...PAPER_RANGE} value={design.paper} format={(v) => v.toFixed(1)} disabled={disabled}
    onChange={(paper) => change({ paper: Math.round(paper * 10) / 10 })} />
)
const watts = (d: Design) => measure(d).heat.toFixed(1)

/* —— Round 1: turns, then the gap —— */

const TURNS_PLAY: Play = {
  job: TURNS_JOB,
  waves: 'core',
  meters: { heat: true },
  byTurns: true,
  ask: {
    no: 2,
    question: '圈数减一半，磁芯里的磁会？',
    options: ['摆得更窄', '不变', '摆得更宽'],
    right: 2,
    todo: '减到 2 圈，看磁密',
    what: '摆得更宽',
    why: '电压没变，每圈分到的多了一倍，磁也多摆一倍。磁芯更烫，再少就满了。现在找最凉的圈数。',
    shown: (d) => turnsOf(d) <= 2,
  },
  controls: ({ design, change, disabled, todo }) => (
    <Slider compact label={todo ?? '副边绕几圈'} hint={`原边总是 ${RATIO} 倍，现在 ${turnsOf(design) * RATIO} 圈`} unit="圈" {...TURNS_RANGE} value={turnsOf(design)} disabled={disabled}
      onChange={(n) => change({ order: plain(Math.round(n)), gap: GAPS[Math.round(n)] })} />
  ),
}
const GAP_PLAY: Play = {
  job: GAP_JOB,
  waves: 'core',
  meters: { left: true },
  ask: {
    no: 1,
    question: '把中柱的缝加宽，哪个会变大？',
    options: ['磁芯里的磁', '留在左边的电流', '两个都变大'],
    right: 1,
    todo: '加宽到 1 mm，看虚线',
    what: '只有电流变大',
    why: '磁只看电压、时间和圈数，一点没动。缝越宽，要更大的电流才撑得起同样的磁。让圆点落进绿格。',
    shown: (d) => d.gap >= 1 - 1e-9,
  },
  controls: ({ design, change, disabled, todo }) => (
    <Slider compact label={todo ?? '中柱的缝'} hint="缝越宽，留在左边的电流越大" unit="mm" {...GAP_RANGE} value={design.gap} format={(v) => v.toFixed(1)} disabled={disabled} onChange={(gap) => change({ gap: Math.round(gap * 10) / 10 })} />
  ),
  note: (d) => `你的方案：副边 ${turnsOf(d)} 圈，缝 ${d.gap.toFixed(1)} mm，断开时还剩 ${measure(d).left.toFixed(1)} A。`,
}
export const TurnsRound = (p: RoundProps) => <Steps {...p} plays={[TURNS_PLAY, GAP_PLAY]} />

/* —— Round 2: the order —— */

const COOL_PLAY: Play = {
  job: COOL_JOB,
  waves: 'winding',
  meters: { heat: true },
  ask: {
    no: 2,
    question: '哪种排法，磁场的山更高？',
    options: ['原原副副', '原副副原', '一样高'],
    right: 0,
    todo: '错开几层，让山矮下来',
    what: '原原副副更高',
    why: '每过一层原边，山高一层；每过一层副边，矮一层。连着排就堆高，错开就抵消。山顶边上的铜最烫。',
    shown: (d) => measure(d).top <= 2,
  },
  controls: orderControl,
}
const LEAK_PLAY: Play = {
  job: LEAK_JOB,
  waves: 'winding',
  meters: { heat: true, leak: true },
  ask: {
    no: 2,
    question: '山压矮一半，漏感会？',
    options: ['还是那么多', '剩一半', '剩三成左右'],
    right: 2,
    todo: '错开，把山压到 2 层',
    what: '只剩三成左右',
    why: '漏感就是山里存的磁，跟着高度的平方走：一半的平方是四分之一，多垫的绝缘再添一点。电路一共要 25 µH，外面的线圈有 21，剩下的靠漏感补。',
    shown: (d) => measure(d).top <= 2,
  },
  controls: orderControl,
  note: (d) => {
    const before = measure({ ...d, order: plain(turnsOf(d)) })
    const m = measure(d)
    return `你排的山高 ${m.top} 层，漏感 ${m.leak.toFixed(1)} µH，发热 ${m.heat.toFixed(1)} W（没算缝边），比不错开时少了 ${(before.heat - m.heat).toFixed(1)} W。剩下的热，真机要靠风扇或散热片带走。`
  },
}
export const OrderRound = (p: RoundProps) => <Steps {...p} plays={[COOL_PLAY, LEAK_PLAY]} />

/* —— Round 3: insulation, then other conditions and nothing to see until the part is sent in —— */

const PAPER_PLAY: Play = {
  job: PAPER_JOB,
  waves: 'winding',
  meters: { heat: true },
  ask: {
    no: 2,
    question: `每处绝缘都垫到 ${DESIGN_MM} mm，还塞得下吗？`,
    options: ['还很空', '刚好', '塞不下'],
    right: 2,
    todo: `先把绝缘垫到 ${DESIGN_MM} mm`,
    what: '塞不下',
    why: '原边和副边挨着 7 处，每处都要垫够。绝缘不能省，只能少挨几处。',
    shown: (d) => d.paper >= DESIGN_MM - 1e-9,
  },
  controls: (p) => (
    <>
      {p.seen ? <Order value={p.design.order} onChange={(order) => p.change({ order })} disabled={p.disabled} /> : null}
      <Paper {...p} />
    </>
  ),
}

const goalText = (task: Task) => {
  const [lo, hi] = leakGoal(task.outside!)
  return `漏感要 ${lo} 到 ${hi} µH`
}

function LastStep({ win, fail, live, misses, kept }: RoundProps) {
  // Another try gets the other job, so what carries over is the reasoning and not the order of the tiles.
  const [first] = useState(misses)
  const which = first % LAST_JOBS.length
  const { task, start } = LAST_JOBS[which]
  const before = recall(kept, '0') ?? start
  const [design, change] = useDesign(kept, `last${which}`, turnsOf(before) === turnsOf(start) ? before : start)
  /** What was sent in last, passed or not. Its hill stays on screen, because it says how far off it was. */
  const [tried] = useState(() => recall(kept, 'tried'))
  const old = tried ?? before
  const m = measure(old)
  const inspection = useInspection(live, design, task, { win: () => win(finished(design)), fail })
  const going = inspection.going || !live
  const send = () => {
    keep(kept, 'tried', design)
    inspection.start()
  }
  const dock = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (inspection.said) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [inspection.said])
  const changes = [
    { what: '外面的线圈', from: String(LEAK_JOB.task.outside), to: `${task.outside} µH` },
    { what: '副边', from: String(turnsOf(PAPER_JOB.start)), to: `${turnsOf(start)} 圈` },
    { what: '发热最多', from: String(PAPER_JOB.task.heat), to: `${task.heat} W` },
  ].filter((c) => !c.to.startsWith(`${c.from} `))
  return (
    <>
      <Scene design={design} task={task} live={live} waves="winding" hidden={!going} old={old} checking={inspection.checking} said={inspection.said} show={{ heat: true, leak: true }} />
      <Dock>
        <div ref={dock} className="sand-dock">
          <Brief changes={changes} />
          <p className="sand-tried">
            <b>{goalText(task)}。</b>
            虚线是{tried ? '刚才试的' : '上次的'}“{old.order.map((l) => NAMES[l]).join('')}”：山高 {m.top} 层，漏感 {m.leak.toFixed(1)} µH。
          </p>
          <Commit inspection={{ ...inspection, start: send }}>
            <Order value={design.order} onChange={(order) => change({ order })} disabled={going} />
            <Paper design={design} change={change} disabled={going} />
          </Commit>
        </div>
      </Dock>
    </>
  )
}

function finished(d: Design) {
  const m = measure(d)
  return `你的变压器：层间绝缘 ${d.paper.toFixed(1)} mm（本例要 ${REQUIRED_MM}），山高 ${m.top} 层，漏感 ${m.leak.toFixed(1)} µH，发热 ${watts(d)} W（没算缝边），厚 ${m.depth.toFixed(1)} mm。`
}

export const PaperRound = (p: RoundProps) => (p.step === 0 ? <Step key="0" {...p} play={PAPER_PLAY} last={false} /> : <LastStep {...p} />)
