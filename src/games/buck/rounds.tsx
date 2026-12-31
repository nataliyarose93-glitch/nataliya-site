import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import { volts } from './Board'
import {
  BATTERY, FIRST_DUTY, HALF_ON, KNOWN, LAYOUT_OF, LESSONS, LONGEST, NEW_INPUTS, outputVolts, RATED, SHORTEST, troubleOf, WANTED,
  type Kind, type Target, type Trouble,
} from './physics'
import { Scene, SLOW, type Setting } from './Scene'

const setOf = (kind: Kind, vin: number, duty: number): Setting => ({ parts: LAYOUT_OF[kind], turned: false, vin, duty })
const pct = (share: number) => `${Math.round(share * 100)}%`

function whyNot(trouble: Trouble, kind: Kind, vin: number, duty: number, { volts: want }: Target): Failure {
  const out = volts(outputVolts(kind, vin, duty))
  if (trouble === 'burst')
    return { title: '电容爆开了', hint: `断开的时间只剩 ${pct(1 - duty)}，输出冲到 ${out}，本例的电容最多承受 ${RATED} V。真的电容爆开，会喷出滚烫的液体，可能伤到眼睛。` }
  if (trouble === 'never')
    return kind === 'buck'
      ? { title: '这样接，升不上去', hint: `中间点最高就是输入的 ${vin} V，平均下来只会更低，到不了 ${want} V，真的设备会关机或反复重启。线圈得换到电池那边。` }
      : { title: '这样接，降不下来', hint: `就算开关不动，电也会从线圈和单向阀流过去，输出至少接近 ${vin} V，真的 ${want} V 设备可能会烧坏。要降到 ${want} V，线圈得换到小船那边。` }
  if (kind === 'buck')
    return trouble === 'low'
      ? { title: '电压不够', hint: `中间点有 ${vin} V，可只占了 ${pct(duty)} 的时间，平均才 ${out}。接通再久一点。真的设备电压不够，会关机或反复重启。` }
      : { title: '电压太高', hint: `中间点有 ${vin} V，占了 ${pct(duty)} 的时间，平均就有 ${out}。接通短一点。真的设备电压太高，会烧坏。` }
  return trouble === 'low'
    ? { title: '跳得不够高', hint: `接通只占 ${pct(duty)}，线圈存得少，一断开只推到 ${out}。接通再久一点。真的设备电压不够，会关机或反复重启。` }
    : { title: '跳得太高', hint: `接通占了 ${pct(duty)}，线圈存得多，一断开推到了 ${out}。接通短一点。真的设备电压太高，会烧坏。` }
}

const OnTime = ({ duty, onChange, label = '开关接通的时间', disabled }: {
  duty: number; onChange: (duty: number) => void; label?: string; disabled?: boolean
}) => (
  <Slider
    label={label}
    hint="占一个周期的多少"
    unit="%"
    value={duty * 100}
    onChange={(v) => onChange(v / 100)}
    min={SHORTEST * 100}
    max={LONGEST * 100}
    disabled={disabled}
    compact
  />
)

/** Enter on the slider commits. */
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
    dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [stage])
  return dock
}

/* —— Round 2: guess, then watch what a longer on-time does —— */

type Question = { no: number; ask: string; options: string[]; right: number; what: string; why: string }
const QUESTIONS: Question[][] = [
  [
    {
      no: 1, ask: '开关每次接通更久，中间点的方波会？', options: ['变高', '变宽', '不变'], right: 1,
      what: '变宽', why: '高度还是输入的 12 V，只是占的时间多了，所以平均也就是输出，跟着升高。',
    },
  ],
  [
    {
      no: 2, ask: '接通更久，线圈电流会爬得？', options: ['更高', '一样高', '更低'], right: 0,
      what: '更高', why: '充得久，线圈里存的能就多。',
    },
    {
      no: 1, ask: '那开关一断，中间点会跳得？', options: ['更高', '一样高', '更低'], right: 0,
      what: '更高', why: '存得多，断开的时间又短，就推得更高。',
    },
  ],
]
const LANES: { range: [number, number]; amps: [number, number] }[] = [
  { range: [-2, 19], amps: [0, 0.6] },
  { range: [-4, 42], amps: [0, 4] },
]
/** Moved this far, the change is plain to see. */
const PLAIN = 0.12

/** Each step has its own answers and slider. */
export const Watch = (p: RoundProps) => <Lesson key={p.step} {...p} />

function Lesson({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const { kind, target } = LESSONS[step]
  const asked = QUESTIONS[step]
  // Answers count from 1. A retry does not ask again.
  const [first, setFirst] = useKept(kept, `first-${step}`, 0)
  const [second, setSecond] = useKept(kept, `second-${step}`, 0)
  const [duty, setDuty] = useKept(kept, `duty-${step}`, FIRST_DUTY)
  const [seen, setSeen] = useKept(kept, `seen-${step}`, 0)
  const answers = [first, second].slice(0, asked.length)
  const open = answers.indexOf(0)
  const dock = useHandOver(open, step > 0)

  const trial = useTrial(live, 0.9, () => {
    const trouble = troubleOf(kind, BATTERY, duty, target)
    if (trouble) return fail(whyNot(trouble, kind, BATTERY, duty, target))
    if (step === LESSONS.length - 1) return win()
    nextStep()
  })
  const change = (v: number) => {
    setDuty(v)
    if (Math.abs(v - FIRST_DUTY) > PLAIN) setSeen(1)
  }
  const locked = trial.running

  return (
    <>
      <Scene
        setting={setOf(kind, BATTERY, duty)}
        live={live}
        powered
        target={target}
        {...LANES[step]}
        ghost={GHOSTS[step]}
        bang={!live && outputVolts(kind, BATTERY, duty) > RATED ? 'capacitor' : undefined}
      />
      <Dock>
        <div ref={dock} className="buck-rows">
          {open >= 0 ? (
            <Guess
              key={`${step} ${open}`}
              no={asked[open].no}
              question={asked[open].ask}
              options={asked[open].options.map((text, i) => ({ id: String(i + 1), text }))}
              onPick={(id) => (open === 0 ? setFirst : setSecond)(Number(id))}
            />
          ) : (
            <>
              {seen ? (
                <Verdicts items={asked.map((q, i) => ({ no: q.no, right: answers[i] === q.right + 1, what: q.what, why: q.why }))} />
              ) : null}
              <div className="g-dock-row" onKeyDown={onEnter(trial.start, locked || !seen)}>
                <OnTime duty={duty} onChange={change} label={seen ? undefined : '往右拖，看波形'} disabled={locked} />
                <button type="button" className="g-btn" disabled={locked || !seen} onClick={trial.start}>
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
const GHOSTS = LESSONS.map(({ kind }) => ({ ...setOf(kind, BATTERY, FIRST_DUTY), name: '原来' }))

/* —— Round 3: another battery. Choose the wiring and the on-time, and only then see —— */

const WAYS = [
  { kind: 'buck', name: '线圈靠小船', term: '降压 Buck' },
  { kind: 'boost', name: '线圈靠电池', term: '升压 Boost' },
] as const
const BEFORE = WAYS.map(({ kind }) => {
  const { vin, duty } = KNOWN[kind]
  return { ...setOf(kind, vin, duty), name: `上次输入 ${vin} V，接通 ${pct(duty)}` }
})
const RUN = SLOW * 1.2
const RANGES: [number, number][] = [[-2, 26], [-3, 31]]
const AMPS: [number, number][] = [[0, 0.8], [0, 4]]

export function Decide({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  // Another try gets another battery, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const vin = NEW_INPUTS[step][first % 2]
  // It opens with the wiring that was used last, which is the wrong one each time.
  const [way, setWay] = useKept(kept, 'way', 1)
  const [duty, setDuty] = useKept(kept, 'duty', HALF_ON)
  const [done, setDone] = useState(false)
  const { kind } = WAYS[way]
  const before = kept.get('solved') ?? BATTERY
  const trial = useTrial(live, RUN, () => {
    const trouble = troubleOf(kind, vin, duty, WANTED)
    if (trouble) return fail(whyNot(trouble, kind, vin, duty, WANTED))
    setDone(true)
  })
  const powered = trial.running || done || !live
  const out = outputVolts(kind, vin, duty)
  const dock = useHandOver(`${step} ${done}`)
  const next = () => {
    if (step === NEW_INPUTS.length - 1)
      return win(`输入 ${before} V，你往下降；只剩 ${vin} V，你换个接法往上升。小船一直有 12 V 左右。`)
    kept.set('solved', vin)
    setDone(false)
    nextStep()
  }

  return (
    <>
      <Scene
        setting={setOf(kind, vin, duty)}
        live={live}
        powered={powered}
        target={WANTED}
        range={RANGES[way]}
        amps={AMPS[way]}
        ghost={powered ? undefined : BEFORE[way]}
        bang={powered && out > RATED ? 'capacitor' : undefined}
      />
      <Dock>
        <div ref={dock} className="buck-rows">
          {done ? (
            <div className="g-dock-row">
              <p className="buck-tip is-why" role="status">
                {kind === 'buck'
                  ? `方波高 ${vin} V，占 ${pct(duty)} 的时间，平均下来就是 ${volts(out)}。`
                  : `开关一断，线圈和电池一起推，把 ${vin} V 的输入推到 ${volts(out)}。`}
              </p>
              <button type="button" className="g-btn" data-main-control onClick={next}>
                {step === NEW_INPUTS.length - 1 ? '完成' : '下一块电池'}
              </button>
            </div>
          ) : (
            <>
              <div className="buck-plan">
                <Brief changes={[{ what: '电池', from: String(before), to: `${vin} V` }]} />
                <div className="buck-ways" role="group" aria-label="线圈放哪边">
                  {WAYS.map((w, i) => (
                    <button key={w.kind} type="button" className="buck-way" aria-pressed={way === i} disabled={trial.running} onClick={() => setWay(i)}>
                      <b>{w.name}</b>
                      <small>{w.term}</small>
                    </button>
                  ))}
                </div>
              </div>
              <div className="g-dock-row" onKeyDown={onEnter(trial.start, trial.running)}>
                <OnTime duty={duty} onChange={setDuty} disabled={trial.running} />
                <button type="button" className="g-btn" disabled={trial.running} onClick={trial.start}>
                  通电
                </button>
              </div>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}
