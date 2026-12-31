import { useMemo, useState, type ReactNode } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type RoundProps } from '../kit/Game'
import { Guess, Verdicts, type Verdict } from '../kit/Guess'
import { onEnter, useHandOn } from '../kit/handOn'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import { TANK } from '../llc/physics'
import { Scene } from '../llc/Scene'
import { HIGH, LOW, voltsAt } from '../llc/tasks'
import { above, failureOf, kilo, micro, ROOM, turnsText, type Knob } from './cards'
import { Hill } from './Hill'
import {
  BOTH_JOBS, CHIP, COIL_JOBS, COIL_RATIO, FIRST_LM, FIRST_RATIO, HENRYS, idleAmps, LEG_OF, NAMES, outcomeOf, plain, RATIOS, TURN_JOBS, worldOf,
  type Design, type Job, type Leg,
} from './tasks'

type ControlProps = { value: number; onChange: (v: number) => void; disabled?: boolean }
const Turns = (p: ControlProps) => (
  <Slider compact label="匝比" hint="左边几圈，对右边一圈" unit=": 1" min={RATIOS[0]} max={RATIOS[1]} step={0.5} format={turnsText} {...p} />
)
const Coil = (p: ControlProps) => (
  <Slider compact label="励磁电感" hint="变压器左边自带的" unit="µH" min={HENRYS[0]} max={HENRYS[1]} log format={micro} {...p} />
)

const ORDER: Leg[] = ['day', 'night', 'outage']

type Way = 'less' | 'same' | 'more'
type Asked = { question: string; options: { id: Way; text: string }[]; right: Way; what: string; why: string }

/* —— Round 1: turns —— */

const TURNS_ASKED: Asked = {
  question: '输出只有 36 V，太低了。左边的线圈该？',
  options: [{ id: 'more', text: '多绕几圈' }, { id: 'same', text: '圈数没关系' }, { id: 'less', text: '少绕几圈' }],
  right: 'less',
  what: '少绕几圈',
  why: '左边圈数少，每圈分到的电压就多。右边每圈也一样多，输出就高。',
}

export const Turn = (p: RoundProps) => (p.step === 0 ? <PlainStep key="plain" {...p} /> : <TurnStep key="chip" {...p} />)

function PlainStep({ nextStep, live, kept }: RoundProps) {
  const [ratio, setRatio] = useKept(kept, 'ratio0', FIRST_RATIO)
  const [picked, pick] = useKept(kept, 'way', -1)
  const asked = TURNS_ASKED
  const way = asked.options[picked]?.id
  const setting = plain(ratio)
  const volts = voltsAt(setting)
  const good = volts >= LOW && volts <= HIGH
  const dock = useHandOn(way ? 1 : 0)
  return (
    <>
      <Scene setting={setting} live={live} load="lamp" hill={<Hill stops={{ day: setting }} view="day" secret={!way} />} />
      <Dock>
        <div ref={dock} className="llc-dock" onKeyDown={onEnter(() => way && good && nextStep())}>
          {!way ? (
            <Guess question={asked.question} options={asked.options} onPick={(id) => pick(asked.options.findIndex((o) => o.id === id))} />
          ) : (
            <>
              <Turns value={ratio} onChange={setRatio} />
              <div className="g-dock-row">
                {ratio === FIRST_RATIO ? <p className="llc-fact">拖动滑块，让输出进绿带。</p> : <Verdicts items={[verdict(asked, way, 3)]} />}
                <button type="button" className="g-btn" disabled={!good} onClick={nextStep}>{good ? '接上芯片' : volts > HIGH ? '太高了' : '还不够'}</button>
              </div>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}
const verdict = (asked: Asked, way: Way, no: number): Verdict => ({ no, right: way === asked.right, what: asked.what, why: asked.why })

function TurnStep(p: RoundProps) {
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [set] = useState(p.misses % 2)
  const job = TURN_JOBS[set]
  return (
    <Machine
      {...p}
      job={job}
      knobs={['ratio']}
      start={{ ratio: p.kept.get('ratio0') ?? FIRST_RATIO, lm: TANK.lm }}
      first="day"
      fact={<>换了一台，平时母线 {job.day} V。芯片自己找频率，三个时候都要进绿带，停电时离危险区至少 {ROOM}%（本例）。</>}
      note={(d, o) => `你选了 ${turnsText(d.ratio)} : 1：平时 ${kilo(o.day.f)} kHz，离谐振频率不远；停电 ${kilo(o.outage.f)} kHz，深夜 ${kilo(o.night.f)} kHz。`}
    />
  )
}

/* —— Round 2: magnetising inductance —— */

const COIL_ASKED: Asked = {
  question: '停电时山太矮，够不着绿带。励磁电感换小，山顶会？',
  options: [{ id: 'less', text: '变矮' }, { id: 'same', text: '不变' }, { id: 'more', text: '变高' }],
  right: 'more',
  what: '变高',
  why: '励磁电感小，左边来回跑的电流就大。频率低的时候，它给谐振电容多充电，下一推更有劲。',
}

export const Magnet = (p: RoundProps) => <MagnetStep key={p.step} {...p} />

function MagnetStep(p: RoundProps) {
  const [set] = useState(p.misses % 2)
  const job = COIL_JOBS[p.step][set]
  return (
    <Machine
      {...p}
      job={job}
      knobs={['lm']}
      start={{ ratio: COIL_RATIO, lm: p.step ? (p.kept.get('lm0') ?? FIRST_LM) : FIRST_LM }}
      first="outage"
      asked={p.step ? undefined : COIL_ASKED}
      fact={p.step
        ? <>这台停电时只掉到 {job.outage} V，可是更怕热：平时空跑的电流（虚线）最多 {job.idle} A。</>
        : <>匝比定好了，8 : 1。停电时离危险区至少 {ROOM}%，平时空跑的电流（虚线）最多 {job.idle} A（本例）。</>}
      note={(d, o) => `第一台你选了 ${micro(p.kept.get('lm0') ?? d.lm)} µH，第二台 ${micro(d.lm)} µH，平时空跑的电流 ${idleAmps(o.day).toFixed(1)} A。`}
    />
  )
}

/* —— Round 3: both —— */

export const Both = (p: RoundProps) => <BothStep key={p.step} {...p} />

function BothStep(p: RoundProps) {
  const { step, kept, misses } = p
  const [set] = useState(misses % 2)
  const job = BOTH_JOBS[step][set]
  /** Before the first machine of this round comes the last one of the round before. */
  const oldJob = step ? BOTH_JOBS[step - 1][kept.get('set') ?? 0] : COIL_JOBS[1][0]
  const start = { ratio: kept.get(`ratio${step - 1}`) ?? COIL_RATIO, lm: kept.get(`lm${step - 1}`) ?? 220e-6 }
  return (
    <Machine
      {...p}
      job={job}
      knobs={['ratio', 'lm']}
      start={start}
      first="outage"
      last={{ job: oldJob, design: start }}
      onSolved={() => kept.set('set', set)}
      note={(d, o) => `你选了 ${turnsText(d.ratio)} : 1、${micro(d.lm)} µH：停电时离危险区还有${above(o.outage.f, o.edge)}，平时空跑 ${idleAmps(o.day).toFixed(1)} A。真机还要把芯片的最低频率，从 ${kilo(CHIP.fMin)} kHz 抬到 ${Math.ceil(o.edge / 1e3)} kHz 以上，再留余量，它才降不进危险区。`}
    />
  )
}

/* —— One machine: the chip finds the frequency, the player picks the parts —— */

type MachineProps = RoundProps & {
  job: Job
  knobs: Knob[]
  start: Design
  /** What to look at first. */
  first: Leg
  asked?: Asked
  fact?: ReactNode
  /** The machine before. With it nothing moves until the player commits. */
  last?: { job: Job; design: Design }
  onSolved?: () => void
  note: (design: Design, outcome: ReturnType<typeof outcomeOf>) => string
}

function Machine({ step, nextStep, win, fail, live, kept, job, knobs, start, first, asked, fact, last, onSolved, note }: MachineProps) {
  const [ratio, setRatio] = useKept(kept, `ratio${step}`, start.ratio)
  const [lm, setLm] = useKept(kept, `lm${step}`, start.lm)
  const [picked, pick] = useKept(kept, 'way', -1)
  const [view, look] = useState<Leg>(first)
  const design = useMemo(() => ({ ratio, lm }), [ratio, lm])
  const outcome = useMemo(() => outcomeOf(design, job), [design, job])
  const [before] = useState(() => last && outcomeOf(last.design, last.job))
  const { trouble } = outcome
  const way = asked?.options[picked]?.id
  const asking = asked && !way

  /** Each condition plays for a moment. The first one that goes wrong ends it. */
  const seconds = (leg: Leg) => (trouble && LEG_OF[trouble] === leg && trouble !== 'near' ? 3 : 2.2)
  const after = (leg: Leg, go: () => void) => () =>
    trouble && LEG_OF[trouble] === leg ? fail(failureOf(trouble, outcome, design, job, knobs)) : go()
  const done = () => {
    kept.set(`ratio${step}`, ratio)
    kept.set(`lm${step}`, lm)
    onSolved?.()
    if (step === 0) nextStep()
    else win(note(design, outcome))
  }
  const night = useTrial(live, seconds('night'), after('night', done))
  const day = useTrial(live, seconds('day'), after('day', () => {
    look('night')
    night.start()
  }))
  const outage = useTrial(live, seconds('outage'), after('outage', () => {
    look('day')
    day.start()
  }))
  const going = outage.running || day.running || night.running
  const commit = () => {
    look('outage')
    outage.start()
  }
  // Under a card the drawing stays with what the player tried.
  const running = going || !last || !live
  const dock = useHandOn(way ? 1 : 0)
  const shown = running || !before ? outcome : before
  const leg = running ? view : 'outage'
  const changes = last ? changesOf(last.job, job) : []
  return (
    <>
      <Scene
        key={`${step} ${leg} ${going}`}
        setting={shown[leg]}
        live={live}
        load="mast"
        trial={going}
        limit={(running ? job : last?.job)?.idle && leg === 'day' ? (running ? job : last!.job).idle : undefined}
        idle={running || !last ? undefined : { setting: shown.outage, name: '上一台', bus: job.day }}
        hill={<Hill stops={shown} view={leg} chip idle={!running} />}
      />
      <Dock>
        <div ref={dock} className="llc-dock" onKeyDown={onEnter(() => !asking && !going && commit())}>
          {asking ? (
            <Guess no={3} question={asked.question} options={asked.options} onPick={(id) => pick(asked.options.findIndex((o) => o.id === id))} />
          ) : (
            <>
              {last ? <Brief changes={changes} /> : <p className="llc-fact">{fact}</p>}
              {last ? null : (
                <div className="pw-switch" role="group" aria-label="看哪个时候">
                  {ORDER.map((id) => (
                    <button key={id} type="button" aria-pressed={view === id} disabled={going} onClick={() => look(id)}>{NAMES[id]} {worldOf(job, id).vbus} V</button>
                  ))}
                </div>
              )}
              <div className={`pw-knobs${knobs.length > 1 ? ' is-two' : ''}`}>
                {knobs.includes('ratio') ? <Turns value={ratio} onChange={setRatio} disabled={going} /> : null}
                {knobs.includes('lm') ? <Coil value={lm} onChange={setLm} disabled={going} /> : null}
              </div>
              {asked && way && lm !== start.lm ? <Verdicts items={[verdict(asked, way, 3)]} /> : null}
              <button type="button" className="g-btn" disabled={going} onClick={commit}>{last ? '启动' : '就用它'}</button>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

const changesOf = (from: Job, to: Job) =>
  [
    { what: '平时母线', from: String(from.day), to: `${to.day} V` },
    { what: '停电时母线', from: String(from.outage), to: `${to.outage} V` },
    { what: '空跑电流最多', from: String(from.idle), to: `${to.idle} A` },
  ].filter((c) => !c.to.startsWith(`${c.from} `))
