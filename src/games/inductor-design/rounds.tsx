import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { Brief, type Change } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept, useSim } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import {
  GAP, HOT, KNOWN, lookAt, MANY, MORNING, NORMAL, packed, SAFE_FILL, SAG, SAGGED, settledAt, THIN, tooHot, troubleOf, TURNS, TWISTS, USUAL, WIRE,
  type Choice, type Job, type Trouble, type Twist,
} from './level'
import { Scene, type Ghost } from './Scene'

/* —— Controls —— */

type SettingProps = {
  value: number
  onChange: (v: number) => void
  label?: string
  disabled?: boolean
  /** What it was in the design that worked before. */
  last?: number | string
}
const lastTime = (v?: number | string) => (v === undefined ? undefined : `上次 ${v}`)
const mm = (v: number) => v.toFixed(1)
const Wire = ({ label = '线径', last, ...rest }: SettingProps) => (
  <Slider label={label} hint={lastTime(last) ?? '一束细线的粗细'} unit="mm" {...WIRE} format={mm} {...rest} compact />
)
const Turns = ({ label = '匝数', last, ...rest }: SettingProps) => <Slider label={label} hint={lastTime(last) ?? '线绕几圈'} unit="匝" {...TURNS} {...rest} compact />
const Gap = ({ last, ...rest }: SettingProps) => <Slider label="气隙" hint={lastTime(last) ?? '磁芯中间的缝'} unit="mm" {...GAP} format={mm} {...rest} compact />

/** Sliders and the button that commits to them. Enter on a slider does the same. */
function Commit({ fits, going, onGo, children }: { fits: boolean; going: boolean; onGo: () => void; children: ReactNode }) {
  const off = going || !fits
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !off) onGo()
  }
  return (
    <div className="g-dock-row" onKeyDown={onKeyDown}>
      <div className="g-sliders choke-sliders">{children}</div>
      <button type="button" className="g-btn" disabled={off} onClick={onGo}>
        {fits ? '通电' : '绕不下'}
      </button>
    </div>
  )
}

/** When `stage` changes, the button just pressed is gone. This hands the keyboard on to what replaced it. */
function useHandOn(dock: RefObject<HTMLElement | null>, stage: number) {
  const before = useRef(stage)
  useEffect(() => {
    if (before.current === stage) return
    before.current = stage
    dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [dock, stage])
}

/** The three settings as one object that only changes with them. */
const useChoice = (turns: number, gap: number, wire: number) => useMemo<Choice>(() => ({ turns, gap, wire }), [turns, gap, wire])

/* —— Switching on —— */

/** Seconds. Real parts take many minutes to warm up. */
const WARMS = 2.6
const LOOK = 1
/** A spike has to be seen before it burns the switch. */
const SPIKES = 1.1

/** The player commits. The coil warms up and settles, or the current passes the limit on the way and the switch burns. */
function useSwitchOn(live: boolean, job: Job, choice: Choice, onEnd: (trouble: Trouble | undefined, celsius: number) => void) {
  const [going, setGoing] = useState(false)
  const outcome = useMemo(() => ({ trouble: troubleOf(job, choice), end: settledAt(job, choice) }), [job, choice])
  const { trouble, end } = outcome
  const s = useSim(live && going, () => ({ t: 0, celsius: MORNING, over: 0, burnt: false }), (s, dt) => {
    if (s.over === 0 || trouble === 'hot') {
      s.t += dt
      const share = Math.min(1, s.t / WARMS)
      s.celsius = MORNING + (end - MORNING) * (1 - (1 - share) ** 2)
    }
    const spiking = trouble === 'ripple' || trouble === 'full' || (trouble === 'warm' && lookAt(job, choice, s.celsius).peak > job.limit)
    if (spiking || (trouble === 'hot' && tooHot(s.celsius))) s.over += dt
    if (spiking && s.over > SPIKES) s.burnt = true
    if (s.over > SPIKES + LOOK || (s.over === 0 && s.t > WARMS + LOOK)) onEnd(trouble, s.celsius)
  })
  return { going, start: () => setGoing(true), celsius: going ? s.celsius : end, burnt: s.burnt }
}

/* —— What goes wrong —— */

const BLAST = '真机上，管子可能当场炸裂，碎片会伤人；它坏了往往变成短路，电网也跟着短路，只能靠保险丝断开。'
const AGES = '绝缘长期过热会变脆，一旦短路，真机可能起火。'

type Advice = { ripple: string; full: string; hot: string }
const FEWER = '少绕几匝。'
const WIDER = '气隙开宽一点，或者少绕几匝。'
const ADVICE: Record<'wire' | 'turns' | Twist, Advice> = {
  wire: { ripple: '', full: '', hot: '换粗一点的线。' },
  turns: { ripple: '多绕几匝。', full: FEWER, hot: '线粗一点；绕不下，就少绕几匝。' },
  low: { ripple: '多绕几匝，或者把气隙开窄一点。', full: WIDER, hot: '机箱里更热，线不能变细。少绕几匝，给粗线腾地方。' },
  strong: { ripple: '多绕几匝，或者把气隙开窄一点。', full: `电流比上次大。${WIDER}`, hot: '电流比上次大，线不能变细。绕不下，就少绕几匝。' },
}

function failure(job: Job, choice: Choice, trouble: Trouble, celsius: number, advice: Advice): Failure {
  const l = lookAt(job, choice, trouble === 'ripple' || trouble === 'full' ? MORNING : celsius)
  const amps = `最高冲到 ${l.peak > 99 ? '99 A 以上' : `${l.peak.toFixed(1)} A`}，本例的管子最多 ${job.limit} A。`
  const most = `热的时候，磁芯装到 ${Math.round(l.fill * 100)}%，本例最多 ${SAFE_FILL * 100}%。`
  if (trouble === 'ripple') return { title: '电流起伏太大，管子烧了', hint: `${amps}电感量太小。${advice.ripple}${BLAST}` }
  if (trouble === 'full') return { title: '磁芯饱和，电流猛冲', hint: `${amps}磁芯满了。${advice.full}${BLAST}` }
  if (trouble === 'warm') return { title: '越来越热，磁芯饱和了', hint: `刚开机没事，热了才饱和：铁氧体越热越容易满。${advice.full}${BLAST}` }
  if (trouble === 'hot') return { title: '线圈过热，绝缘撑不久', hint: `到了 ${celsius > 199 ? '200 °C 以上' : `${celsius.toFixed(0)} °C`}，超过本例的上限 ${HOT} °C。线的电阻大，铜损太高。${advice.hot}${AGES}` }
  if (l.fill > 1) return { title: '撑住了，可磁芯已经满了', hint: `${most}电流已经在往上冲。启动、过载，或者再热一点，管子就会烧。${advice.full}` }
  return { title: '撑住了，可磁芯没留余量', hint: `${most}启动、过载，或者再热一点，它就会饱和。${advice.full}${BLAST}` }
}

function result(job: Job, choice: Choice, celsius: number) {
  const { copper, iron, fill } = lookAt(job, choice, celsius)
  const { wire, turns, gap } = choice
  return `线 ${mm(wire)} mm，${turns} 匝，缝 ${mm(gap)} mm。最热 ${celsius.toFixed(0)} °C，磁芯装到 ${Math.round(fill * 100)}%，铜损 ${copper.toFixed(1)} W，铁损 ${iron.toFixed(1)} W。`
}

/* —— Guess, then watch —— */

type Ask<T extends string> = {
  question: string
  options: { id: T; text: string }[]
  right: T
  /** Before and after the answer has been seen. */
  label: string
  what: string
  why: string
}
type GuessDockProps<T extends string> = {
  ask: Ask<T>
  seen: boolean
  guess?: T
  onGuess: (g: T) => void
  onDone: () => void
  children: ReactNode
}

function GuessDock<T extends string>({ ask, seen, guess, onGuess, onDone, children }: GuessDockProps<T>) {
  const dock = useRef<HTMLDivElement>(null)
  useHandOn(dock, guess ? 1 : 0)
  return (
    <Dock>
      <div ref={dock} className={`choke-dock${seen ? ' is-seen' : ''}`}>
        {!guess ? (
          <Guess no={2} question={ask.question} options={ask.options} onPick={onGuess} />
        ) : (
          <>
            {children}
            {seen ? (
              <div className="g-dock-row">
                <Verdicts items={[{ no: 2, right: guess === ask.right, what: ask.what, why: ask.why }]} />
                <button type="button" className="g-btn" onClick={onDone}>
                  看懂了
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Dock>
  )
}

/* —— Round 1: the wire —— */

type First = 'cooler' | 'tight' | 'more'
const THICKER: Ask<First> = {
  question: '把线一路加粗，先看到什么？',
  options: [{ id: 'cooler', text: '变凉' }, { id: 'tight', text: '塞不下' }, { id: 'more', text: '电流变大' }],
  right: 'cooler',
  label: '把线加粗，直到塞不下',
  what: '变凉',
  why: '线粗，电阻小，发热少。再粗，窗口就塞不下了。电流一直没变：它由功率和电网电压决定，和线粗细无关。',
}

function Thicken({ live, nextStep, kept }: RoundProps) {
  const [wire, setWire] = useKept(kept, 'look', THIN.wire)
  const [guess, setGuess] = useState<First>()
  const [seen, setSeen] = useState(false)
  const choice = useChoice(THIN.turns, THIN.gap, wire)
  const celsius = useMemo(() => settledAt(USUAL, choice), [choice])
  const change = (v: number) => {
    setWire(v)
    if (!packed(USUAL, { ...choice, wire: v }).fits) setSeen(true)
  }
  return (
    <>
      <Scene job={USUAL} choice={choice} celsius={celsius} live={live} />
      <GuessDock ask={THICKER} guess={guess} seen={seen} onGuess={setGuess} onDone={nextStep}>
        <Wire label={seen ? undefined : THICKER.label} value={wire} onChange={change} />
      </GuessDock>
    </>
  )
}

function PickWire({ live, win, fail, kept }: RoundProps) {
  const [wire, setWire] = useKept(kept, 'wire', THIN.wire)
  const choice = useChoice(THIN.turns, THIN.gap, wire)
  const on = useSwitchOn(live, SAGGED, choice, (trouble, celsius) => {
    if (trouble) fail(failure(SAGGED, choice, trouble, celsius, ADVICE.wire))
    else win(result(SAGGED, choice, celsius))
  })
  return (
    <>
      <Scene job={SAGGED} choice={choice} celsius={on.celsius} live={live} limits preview={!on.going} warming={on.going} burnt={on.burnt} />
      <Dock>
        <div className="choke-dock">
          <Brief changes={DIP} />
          <Commit fits={packed(SAGGED, choice).fits} going={on.going} onGo={on.start}>
            <Wire value={wire} onChange={setWire} disabled={on.going} />
          </Commit>
        </div>
      </Dock>
    </>
  )
}

const averageOf = (job: Job) => lookAt(job, KNOWN, HOT).worst.mean.toFixed(1)
const DIP: Change[] = [
  { what: '电网', from: String(NORMAL), to: `${SAG} V` },
  { what: '最高处平均', from: averageOf(USUAL), to: `${averageOf(SAGGED)} A` },
]

export const WireRound = (p: RoundProps) => (p.step === 0 ? <Thicken {...p} /> : <PickWire {...p} />)

/* —— Round 2: the turns —— */

type Ripple = 'less' | 'same' | 'more'
const HALVED: Ask<Ripple> = {
  question: '匝数减一半，电流的起伏会？',
  options: [{ id: 'less', text: '变小' }, { id: 'same', text: '不变' }, { id: 'more', text: '变大' }],
  right: 'more',
  label: `减到 ${MANY.turns / 2} 匝，看起伏`,
  what: '变大',
  why: '匝数减半，电感量只剩约四分之一，拦不住电流，起伏大了约 4 倍。平均电流没变。',
}
const BEFORE: Ghost = { job: SAGGED, choice: MANY, celsius: settledAt(SAGGED, MANY), name: `${MANY.turns} 匝` }

function Halve({ live, nextStep, kept }: RoundProps) {
  const [turns, setTurns] = useKept(kept, 'turns', MANY.turns)
  const [guess, setGuess] = useState<Ripple>()
  const [seen, setSeen] = useState(false)
  const choice = useChoice(turns, MANY.gap, MANY.wire)
  const celsius = useMemo(() => settledAt(SAGGED, choice), [choice])
  const change = (v: number) => {
    setTurns(v)
    if (v <= MANY.turns / 2) setSeen(true)
  }
  return (
    <>
      <Scene job={SAGGED} choice={choice} celsius={celsius} live={live} ghost={guess ? BEFORE : undefined} />
      <GuessDock ask={HALVED} guess={guess} seen={seen} onGuess={setGuess} onDone={nextStep}>
        <Turns label={seen ? undefined : HALVED.label} value={turns} onChange={change} />
      </GuessDock>
    </>
  )
}

function PickTurns({ live, win, fail, kept }: RoundProps) {
  const [turns, setTurns] = useKept(kept, 'turns', MANY.turns / 2)
  const [wire, setWire] = useKept(kept, 'wire', MANY.wire)
  const choice = useChoice(turns, MANY.gap, wire)
  const on = useSwitchOn(live, SAGGED, choice, (trouble, celsius) => {
    if (trouble) fail(failure(SAGGED, choice, trouble, celsius, ADVICE.turns))
    else win(result(SAGGED, choice, celsius))
  })
  return (
    <>
      <Scene job={SAGGED} choice={choice} celsius={on.celsius} live={live} limits preview={!on.going} warming={on.going} burnt={on.burnt} />
      <Dock>
        <Commit fits={packed(SAGGED, choice).fits} going={on.going} onGo={on.start}>
          <Turns value={turns} onChange={setTurns} disabled={on.going} />
          <Wire value={wire} onChange={setWire} disabled={on.going} />
        </Commit>
      </Dock>
    </>
  )
}

export const TurnsRound = (p: RoundProps) => (p.step === 0 ? <Halve {...p} /> : <PickTurns {...p} />)

/* —— Round 3: other conditions, nothing to see until it is switched on —— */

const LAST: Ghost = { job: SAGGED, choice: KNOWN, celsius: settledAt(SAGGED, KNOWN), name: '上次' }
const height = (job: Job) => String(job.core.window.height * 1e3)
const CHANGES: Record<Twist, (job: Job) => Change[]> = {
  low: (job) => [
    { what: '窗口高', from: height(SAGGED), to: `${height(job)} mm` },
    { what: '机箱里', from: String(SAGGED.air), to: `${job.air} °C` },
  ],
  strong: (job) => [
    { what: '功率', from: String(SAGGED.watts / 1000), to: `${job.watts / 1000} kW` },
    { what: '管子最多', from: String(SAGGED.limit), to: `${job.limit} A` },
  ],
}

export function BlindRound({ live, win, fail, misses, kept }: RoundProps) {
  const [first] = useState(misses)
  const { id, job } = TWISTS[first % TWISTS.length]
  const [turns, setTurns] = useKept(kept, `${id}-turns`, KNOWN.turns)
  const [gap, setGap] = useKept(kept, `${id}-gap`, KNOWN.gap)
  const [wire, setWire] = useKept(kept, `${id}-wire`, KNOWN.wire)
  const choice = useChoice(turns, gap, wire)
  const on = useSwitchOn(live, job, choice, (trouble, celsius) => {
    if (trouble) fail(failure(job, choice, trouble, celsius, ADVICE[id]))
    else win(result(job, choice, celsius))
  })
  return (
    <>
      <Scene job={job} choice={choice} celsius={on.celsius} live={live} limits before={on.going || !live ? undefined : LAST} ghost={on.going || !live ? LAST : undefined} warming={on.going} burnt={on.burnt} />
      <Dock>
        <div className="choke-dock">
          <Brief changes={CHANGES[id](job)} />
          <Commit fits={packed(job, choice).fits} going={on.going} onGo={on.start}>
            <Turns last={KNOWN.turns} value={turns} onChange={setTurns} disabled={on.going} />
            <Wire last={mm(KNOWN.wire)} value={wire} onChange={setWire} disabled={on.going} />
            <Gap last={mm(KNOWN.gap)} value={gap} onChange={setGap} disabled={on.going} />
          </Commit>
        </div>
      </Dock>
    </>
  )
}
