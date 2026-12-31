import { useEffect, useRef, useState } from 'react'
import { Brief } from '../kit/Brief'
import { Commit } from '../kit/Commit'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import { micro } from './Circuit'
import { COILS, FIRST, KNOWN, lowestFrom, NEW_BEATS, troubleOf, type Beat, type Trouble } from './physics'
import { micros, Scene, showAmps, swingOf } from './Scene'

const START = 220e-6
const REAL: Record<Trouble, string> = {
  wavy: '真机上，电流冲得太高，磁芯会饱和，管子可能当场烧坏。',
  slow: '真机上，用电一变多，电流跟不上，输出就会往下掉。',
}

const Coil = ({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) => (
  <Slider compact label="电感量" hint="线圈有多“不爱变”" unit="µH" value={value} onChange={onChange} min={COILS[0]} max={COILS[1]} log format={micro} disabled={disabled} />
)

const why = (trouble: Trouble, henries: number, beat: Beat): Failure =>
  trouble === 'wavy'
    ? { title: '电流起伏太大', hint: `每次接通 ${micros(beat.on)} µs，电流就爬高 ${showAmps(swingOf(henries, beat))}，冲出了绿带。换大一点的线圈。${REAL.wavy}` }
    : { title: '电流爬得太慢', hint: `线圈太大，过了 ${micros(beat.by)} µs，电流还会掉到 ${showAmps(lowestFrom(henries, beat))}。换小一点的。${REAL.slow}` }

type Idea = 'higher' | 'same' | 'lower'
const IDEAS: { id: Idea; text: string }[] = [
  { id: 'higher', text: '更高' },
  { id: 'same', text: '一样高' },
  { id: 'lower', text: '更矮' },
]
const OLD = { henries: START, beat: FIRST, name: `原来的 ${micro(START)} µH` }

/** Round 2, second step: a guess, then the slider answers, then choose and commit. */
export function ChooseCoil({ win, fail, live, kept }: RoundProps) {
  const [henries, setHenries] = useKept(kept, 'henries', START)
  const [idea, setIdea] = useState<Idea | 'told' | undefined>(() => (kept.has('told') ? 'told' : undefined))
  const [seen, setSeen] = useState(false)
  const dock = useRef<HTMLDivElement>(null)
  const trial = useTrial(live, 1, () => {
    const trouble = troubleOf(henries, FIRST)
    if (trouble) return fail(why(trouble, henries, FIRST))
    win(`你选了 ${micro(henries)} µH：每次只爬高 ${showAmps(swingOf(henries, FIRST))}，也赶得上。`)
  })
  // The button just pressed is gone, so hand the keyboard on to the slider.
  useEffect(() => {
    if (idea && idea !== 'told') dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [idea])
  const change = (v: number) => {
    setHenries(v)
    if (v >= START * 1.8) setSeen(true)
  }
  return (
    <>
      <Scene henries={henries} beat={FIRST} live={live} ghost={OLD} />
      <Dock>
        <div ref={dock}>
          {!idea ? (
            <Guess no={2} question="线圈换大一倍，接通同样久，电流会爬得？" options={IDEAS} onPick={(id) => { setIdea(id); kept.set('told', 1) }} />
          ) : (
            <Commit
              button="就用它" disabled={trial.running} onStart={trial.start}
              below={
                seen && idea !== 'told' ? (
                  <Verdicts items={[{ no: 2, right: idea === 'lower', what: '更矮', why: '线圈越大，电流变得越慢。再大下去，它就赶不上了。' }]} />
                ) : idea === 'told' ? undefined : <p className="coil-tip">往右拖，看 2 号波形怎么变。</p>
              }
            >
              <Coil value={henries} onChange={change} disabled={trial.running} />
            </Commit>
          )}
        </div>
      </Dock>
    </>
  )
}

const RUN = 3
const LAST = { ...KNOWN, name: `上次 ${micro(KNOWN.henries)} µH ` }

/** Round 3: the machine works at another speed, and nothing moves before the player commits. */
export function Decide({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  const [henries, setHenries] = useKept(kept, `henries${step}`, KNOWN.henries)
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const beat = NEW_BEATS[step][first % 2]
  const longer = beat.on > KNOWN.beat.on
  const times = longer ? `${(beat.on / KNOWN.beat.on).toFixed(1).replace('.0', '')} 倍` : `${Math.round((beat.on / KNOWN.beat.on) * 100)}%`
  const trial = useTrial(live, RUN, () => {
    const trouble = troubleOf(henries, beat)
    if (trouble) {
      const base = why(trouble, henries, beat)
      return fail(
        longer && trouble === 'wavy'
          ? { title: base.title, hint: `每次接通的时间是原来的 ${times}，电流也多爬了，一次 ${showAmps(swingOf(henries, beat))}。接通久多少，线圈就要大多少。${REAL.wavy}` }
          : !longer && trouble === 'slow'
            ? { title: base.title, hint: `时间只有原来的 ${times}，这只线圈来不及，电流只有 ${showAmps(lowestFrom(henries, beat))}。接通短了，线圈也要小。${REAL.slow}` }
            : base,
      )
    }
    if (step === NEW_BEATS.length - 1) return win(`开关快了，线圈从 ${micro(KNOWN.henries)} 换到 ${micro(henries)} µH 就够。`)
    nextStep()
  })
  return (
    <>
      <Scene key={step} henries={henries} beat={beat} live={live} ghost={LAST} powered={trial.running || !live} />
      <Dock>
        <Commit
          button="通电" disabled={trial.running} onStart={trial.start}
          above={
            <Brief
              changes={[
                { what: '每次接通', from: micros(KNOWN.beat.on), to: `${micros(beat.on)} µs` },
                { what: '限时', from: micros(KNOWN.beat.by), to: `${micros(beat.by)} µs` },
              ]}
            />
          }
        >
          <Coil value={henries} onChange={setHenries} disabled={trial.running} />
        </Commit>
      </Dock>
    </>
  )
}
