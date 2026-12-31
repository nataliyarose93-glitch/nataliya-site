import { useMemo, useState, type ReactNode } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts, type Verdict } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Trial } from '../kit/Trial'
import { useHandOn } from '../kit/useHandOn'
import { ByHand } from './ByHand'
import {
  BUS, FEWEST, filmOf, FIRST, FULL_AMPS, KNOWN, LONGEST, MOST, MOST_AMPS, MOST_VOLTS, NEW_JOBS, PRIMARY_TURNS, RATING, SECOND, settle,
  SHORTEST, SLACK, SPAN, troubleOf, type Design, type Trouble,
} from './physics'
import { Scene } from './Scene'
import type { Ghost } from './waves'

const micro = (s: number) => (s * 1e6).toFixed(1)
const bandOf = (rated: number) => ({ from: rated * (1 - SLACK), to: rated * (1 + SLACK) })
/** Seconds for both periods on the screen. */
const PLAY = 8

type ControlProps = { value: number; onChange: (v: number) => void; disabled?: boolean }
const Turns = (p: ControlProps) => (
  <Slider label="右边线圈" hint={`左边固定 ${PRIMARY_TURNS} 圈`} unit="圈" min={FEWEST} max={MOST} step={1} format={(v) => v.toFixed(0)} compact {...p} />
)
const OnTime = (p: ControlProps) => (
  <Slider label="接通时间" hint="每个周期 15.4 µs" unit="µs" min={SHORTEST} max={LONGEST} step={0.1e-6} format={micro} compact {...p} />
)

/* —— Round 1: guess, watch, then be the switch —— */

type Level = 'up' | 'same' | 'down'
type Start = 'zero' | 'half' | 'top'
const LEVELS: { id: Level; text: string }[] = [{ id: 'up', text: '开始升' }, { id: 'same', text: '不动' }, { id: 'down', text: '接着降' }]
const STARTS: { id: Start; text: string }[] = [{ id: 'zero', text: '从 0' }, { id: 'half', text: '从半路' }, { id: 'top', text: '从最高点' }]
/** The film stops here until the player has guessed what comes next. */
const [STORED, GIVEN] = [FIRST.parts[0].to, FIRST.parts[1].to]

export function Watch(p: RoundProps) {
  return p.step === 0 ? <Look {...p} /> : <ByHand {...p} />
}

function Look({ live, nextStep }: RoundProps) {
  const [level, setLevel] = useState<Level>()
  const [start, setStart] = useState<Start>()
  const dock = useHandOn(start ? 2 : level ? 1 : 0)
  const until = !level ? STORED : !start ? GIVEN : undefined
  return (
    <>
      <Scene key={until} film={FIRST} live={live} span={40e-6} seconds={11} name="控制板" ceiling={18} until={until}
        foot={until ? '后面会怎样，先猜一猜' : '慢放 · 按住波形，停在那一刻'} />
      <Dock>
        <div ref={dock} className="br-dock">
          {!level ? (
            <Guess key="level" no={3} question="开关断开以后，输出的电压会？" options={LEVELS} onPick={setLevel} />
          ) : !start ? (
            <Guess key="start" no={1} question="没放完又接通，电流从哪爬起？" options={STARTS} onPick={setStart} />
          ) : (
            <div className="g-dock-row">
              <Verdicts
                items={[
                  { no: 3, right: level === 'up', what: '开始升', why: '接通时只往磁芯里存，断开才从右边放出去。' },
                  { no: 1, right: start === 'half', what: '从半路', why: '没放完的还在磁芯里，再存就更高。' },
                ]}
              />
              <button type="button" className="g-btn" data-main-control onClick={nextStep}>我来当开关</button>
            </div>
          )}
        </div>
      </Dock>
    </>
  )
}

/* —— Rounds 2 and 3: choose and commit —— */

/** What the player can change. */
type Free = 'turns' | 'on' | 'both'
const DANGER = '真的 400 V 电路里，管子会炸裂，碎片会伤人。'

const reasons: Record<Trouble, (d: Design, free: Free) => Failure> = {
  full: (d, free) => ({
    title: '存满了，开关管炸了',
    hint: `照这样定，输出会顶到 ${settle(d).volts.toFixed(0)} V 左右，负载要的电也跟着变多。每次没放完又接着存，磁芯就满了，电流猛冲上去。${DANGER}${free === 'turns' ? '右边少绕几圈。' : free === 'on' ? '接通短一点。' : '右边少绕几圈，或者接通短一点。'}`,
  }),
  pierced: (d, free) => {
    const { stress, reflected } = settle(d)
    return {
      title: stress > RATING ? '开关管击穿了' : '开关管的余量用光了',
      hint: `断开时要扛 ${stress.toFixed(0)} V：母线 ${d.bus} V，加上输出顶回来的 ${reflected.toFixed(0)} V，再加尖峰。本例最多 ${MOST_VOLTS} V。${
        stress > RATING ? '' : '余量没了，再遇上雷击或更高的尖峰，就会击穿。'
      }${DANGER}接通短一点。${free === 'both' ? '电压不够，再把右边多绕几圈。' : ''}`,
    }
  },
  thin: (d, free) => ({
    title: '离存满太近',
    hint: `电流最高 ${settle(d).peak.toFixed(2)} A，本例最多 ${MOST_AMPS} A。磁芯热了，不到 ${FULL_AMPS} A 就会存满，电流一冲上去，管子就炸裂。${free === 'both' ? '接通久一点，右边少绕几圈，电流就低了。' : free === 'turns' ? '右边少绕几圈。' : '接通短一点。'}`,
  }),
  high: (d, free) => ({
    title: '电压太高',
    hint: `输出到了 ${settle(d).volts.toFixed(1)} V，这里要 ${d.rated} V 左右。真的电压过高，会烧坏后面的电路，甚至起火。${free === 'turns' ? '右边少绕几圈。' : free === 'on' ? '接通短一点。' : '右边少绕几圈，或者接通短一点。'}`,
  }),
  low: (d, free) => ({
    title: '电压太低',
    hint: `输出只有 ${settle(d).volts.toFixed(1)} V，这里要 ${d.rated} V 左右。真的辅助电源电压不够，控制电路会反复重启。${free === 'turns' ? '右边多绕几圈。' : free === 'on' ? '接通久一点。' : '右边多绕几圈，或者接通久一点。'}`,
  }),
}
const judge = (d: Design, free: Free) => {
  const trouble = troubleOf(d)
  return trouble && reasons[trouble](d, free)
}
/** A bang always gets time to be seen. */
const secondsFor = (d: Design, seconds: number) => (troubleOf(d) === 'full' ? 2.3 : seconds)

const useFilm = ({ bus, turns, on, rated, watts }: Design) =>
  useMemo(() => filmOf({ bus, turns, on, rated, watts }), [bus, turns, on, rated, watts])
const useBand = (rated: number) => useMemo(() => bandOf(rated), [rated])

type Change = 'up' | 'same' | 'down'
const CHANGES: { id: Change; text: string }[] = [{ id: 'up', text: '变高' }, { id: 'same', text: '几乎不变' }, { id: 'down', text: '变低' }]

export function Choose(p: RoundProps) {
  return p.step === 0 ? <ChooseTurns {...p} /> : <ChooseTime {...p} />
}

const START: Design = { ...KNOWN, turns: 4 }
const FROM_FOUR: Ghost = { film: filmOf(START), name: `${START.turns} 圈时` }

function ChooseTurns(p: RoundProps) {
  const [turns, setTurns] = useKept(p.kept, 'turns', START.turns)
  const design = { ...KNOWN, turns }
  return (
    <OneThing
      round={p}
      design={design}
      free="turns"
      name="控制板"
      ghost={FROM_FOUR}
      moved={turns !== START.turns}
      question="右边多绕几圈，开关断开时扛的电压会？"
      verdict={(g) => ({ no: 2, right: g === 'same', what: '几乎不变', why: '存和放的时间没变，顶回来的就几乎没变，只是尖峰高了一点。' })}
    >
      {(locked) => <Turns value={turns} onChange={setTurns} disabled={locked} />}
    </OneThing>
  )
}

const FROM_KNOWN: Ghost = { film: filmOf({ ...KNOWN, rated: SECOND.rated, watts: SECOND.watts }), name: `${micro(KNOWN.on)} µs 时` }

function ChooseTime(p: RoundProps) {
  const [on, setOn] = useKept(p.kept, 'on', KNOWN.on)
  const design = { ...KNOWN, ...SECOND, on }
  return (
    <OneThing
      round={p}
      design={design}
      free="on"
      name={SECOND.name}
      ghost={FROM_KNOWN}
      moved={Math.abs(on - KNOWN.on) > 1e-8}
      question="接通久一点，开关断开时扛的电压会？"
      verdict={(g) => ({ no: 2, right: g === 'up', what: '变高', why: '放的时间短了，要更高的电压才放得及。' })}
    >
      {(locked) => <OnTime value={on} onChange={setOn} disabled={locked} />}
    </OneThing>
  )
}

type OneThingProps = {
  round: RoundProps
  design: Design
  free: Free
  name: string
  ghost: Ghost
  moved: boolean
  question: string
  verdict: (guess: Change) => Verdict
  children: (locked: boolean) => ReactNode
}

/** One thing to change while the waveforms follow, after a guess about the switch. */
function OneThing({ round: p, design, free, name, ghost, moved, question, verdict, children }: OneThingProps) {
  const [picked, pick] = useKept(p.kept, `guess${p.step}`, -1)
  const guess = CHANGES[picked]?.id
  const film = useFilm(design)
  const band = useBand(design.rated)
  return (
    <Trial
      round={p}
      judge={() => judge(design, free)}
      button="就用它"
      seconds={secondsFor(design, 1)}
      last={p.step === 1}
      scene={(running) => (
        <Scene key={String(running)} film={film} live={p.live} span={SPAN} seconds={PLAY} name={name} ceiling={26} band={band} limits
          trial={running} ghost={moved ? ghost : undefined} />
      )}
      guess={guess ? null : <Guess no={2} question={question} options={CHANGES} onPick={(id) => pick(CHANGES.findIndex((o) => o.id === id))} />}
    >
      {(locked) => (
        <>
          {children(locked)}
          {moved && guess ? <Verdicts items={[verdict(guess)]} /> : null}
        </>
      )}
    </Trial>
  )
}

const LAST_TIME: Ghost = { film: filmOf(KNOWN), name: '上次' }

/** Each step starts from the old design again. */
export const Decide = (p: RoundProps) => <DecideStep key={p.step} {...p} />

function DecideStep(p: RoundProps) {
  const { step, misses, kept } = p
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const job = NEW_JOBS[step][first % 2]
  const [turns, setTurns] = useKept(kept, `turns${step}`, KNOWN.turns)
  const [on, setOn] = useKept(kept, `on${step}`, KNOWN.on)
  const design = { ...job, turns, on }
  const film = useFilm(design)
  const band = useBand(job.rated)
  const { volts, stress } = settle(design)
  return (
    <Trial
      round={p}
      judge={() => judge(design, 'both')}
      button="启动"
      seconds={secondsFor(design, 3.4)}
      last={step === NEW_JOBS.length - 1}
      note={`这次母线 ${job.bus} V，匝比 ${PRIMARY_TURNS} : ${turns}，接通 ${micro(on)} µs，输出 ${volts.toFixed(1)} V，开关最高扛 ${stress.toFixed(0)} V。`}
      scene={(running) => (
        <Scene key={String(running)} film={film} live={p.live} span={SPAN} seconds={PLAY} name={job.name} ceiling={Math.max(job.rated, KNOWN.rated) * 1.35}
          band={band} limits powered={running} trial={running} ghost={LAST_TIME} />
      )}
    >
      {(locked) => (
        <>
          <Brief
            changes={[
              { what: '母线', from: String(BUS), to: `${job.bus} V` },
              { what: '输出', from: String(KNOWN.rated), to: `${job.rated} V` },
              { what: '功率', from: String(KNOWN.watts), to: `${job.watts} W` },
            ].filter((c) => !c.to.startsWith(`${c.from} `))}
          />
          <div className="br-pair">
            <Turns value={turns} onChange={setTurns} disabled={locked} />
            <OnTime value={on} onChange={setOn} disabled={locked} />
          </div>
        </>
      )}
    </Trial>
  )
}
