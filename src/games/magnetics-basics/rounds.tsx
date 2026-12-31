import { useRef, useState } from 'react'
import { Brief } from '../kit/Brief'
import { Commit } from '../kit/Commit'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useHandOn, useKept, useSim } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import {
  GAP, KNOWN, MELON, NEW_JOBS, PIANO, PIANO_TURNS, SAFE_FILL, showAmps, SPIKY_TURNS, troubleOf, TURNS, view, type Job, type Rig, type Trouble,
} from './level'
import { Scene, type Ghost } from './Scene'

type SettingProps = { value: number; onChange: (v: number) => void; label?: string; disabled?: boolean }
const Turns = ({ label = '匝数', ...rest }: SettingProps) => (
  <Slider label={label} hint="线在磁芯上绕几圈" unit="匝" {...TURNS} {...rest} compact />
)
const Gap = ({ label = '磁芯的缝', ...rest }: SettingProps) => (
  <Slider label={label} hint="画得比实际宽" unit="mm" {...GAP} format={(v) => v.toFixed(2)} {...rest} compact />
)

/* —— Lifting —— */

/** Seconds. A spike has to be seen before it burns the switch. */
const BURNS = 1.1
const RISES = 1.5
const LOOK = 0.9
/** The load of a round without limits hangs in the air already. */
const HANGING = 0.6

/** The player commits: the load goes up, or the switch burns and it stays on the ground. */
function useLift(live: boolean, burns: boolean, onEnd: () => void) {
  const [going, setGoing] = useState(false)
  const { t } = useSim(live && going, () => ({ t: 0 }), (s, dt) => {
    s.t += dt
    if (s.t > (burns ? BURNS : RISES) + LOOK) onEnd()
  })
  const share = Math.min(1, t / RISES)
  return { going, start: () => setGoing(true), lift: burns ? 0 : share * share * (3 - 2 * share), burnt: burns && t > BURNS }
}

/* —— Guess, then watch —— */

type Fill = 'more' | 'same' | 'less'
type LookProps = RoundProps & {
  job: Job
  /** What the waveform is compared with, and where the slider starts. */
  from: Ghost
  control: 'turns' | 'gap'
  /** Far enough to have seen the answer. */
  enough: number
  ask: { no: number; question: string; words: Record<Fill, string>; label: string; done: string }
  answer: { is: Fill; what: string; why: string }
}

function Look({ live, nextStep, job, from, control, enough, ask, answer }: LookProps) {
  const [rig, setRig] = useState<Rig>(from)
  const [guess, setGuess] = useState<Fill>()
  const [seen, setSeen] = useState(false)
  const dock = useRef<HTMLDivElement>(null)
  useHandOn(dock, guess ? 1 : 0)
  const change = (v: number) => {
    setRig({ ...rig, [control]: v })
    if (v >= enough) setSeen(true)
  }
  const Setting = control === 'turns' ? Turns : Gap
  return (
    <>
      <Scene job={job} turns={rig.turns} gap={rig.gap} live={live} lift={HANGING} ghost={guess ? from : undefined} />
      <Dock>
        <div ref={dock} className="s-dock">
          {!guess ? (
            <Guess
              no={ask.no}
              question={ask.question}
              options={(Object.keys(ask.words) as Fill[]).map((id) => ({ id, text: ask.words[id] }))}
              onPick={setGuess}
            />
          ) : (
            <>
              <Setting label={seen ? ask.done : ask.label} value={rig[control]} onChange={change} />
              {seen ? (
                <div className="g-dock-row">
                  <Verdicts items={[{ no: ask.no, right: guess === answer.is, what: answer.what, why: answer.why }]} />
                  <button type="button" className="g-btn" onClick={nextStep}>
                    看懂了
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

/* —— What goes wrong —— */

const BURNT = '真的管子会这样烧坏，还可能变成短路，12 V 就直接通到 5 V 的电机上。'
type Advice = Record<Trouble, string>

function failure(rig: Rig, limit: number, trouble: Trouble, advice: Advice): Failure {
  const { peak, fill } = view(rig)
  const most = `${Math.round(fill * 100)}%`
  if (trouble === 'ripple') return { title: '电流起伏太大，管子烧了', hint: `电流冲到 ${showAmps(peak, limit)}。${BURNT}${advice.ripple}` }
  if (trouble === 'full') return { title: '磁芯满了，电流猛冲', hint: `磁芯装到 ${most}，线圈拦不住电流，管子烧了。${BURNT}${advice.full}` }
  if (fill > 1) return {
    title: '吊起来了，可磁芯已经满了',
    hint: `磁芯装到 ${most}，本例最多 ${SAFE_FILL * 100}%。电流已经在往上冲，东西再重一两成，管子就会烧。${advice.margin}`,
  }
  return {
    title: '吊起来了，可磁芯没留余量',
    hint: `磁芯装到 ${most}，本例最多 ${SAFE_FILL * 100}%。东西再重一点，磁芯再热一点，电流就会猛冲。${advice.margin}`,
  }
}

const BY_TURNS: Advice = { ripple: '匝数太少，多绕几匝。', full: '匝数太多，少绕几匝。', margin: '少绕几匝。' }
const BY_GAP: Advice = { ripple: '缝太宽，线圈变弱了。开窄一点。', full: '把缝再开宽一点。', margin: '缝再开宽一点。' }

/* —— Round 1: turns —— */

const SPIKY: Ghost = { turns: SPIKY_TURNS, gap: 0, amps: MELON.amps, name: `${SPIKY_TURNS} 匝` }

function Melon({ live, win, fail, kept }: RoundProps) {
  const [turns, setTurns] = useKept(kept, 'turns', SPIKY_TURNS)
  const rig = { turns, gap: 0, amps: MELON.amps }
  const trouble = troubleOf(rig, MELON.limit)
  const lift = useLift(live, trouble === 'ripple' || trouble === 'full', () => {
    if (trouble) fail(failure(rig, MELON.limit, trouble, BY_TURNS))
    else win(`你绕了 ${turns} 匝，磁芯最满 ${Math.round(view(rig).fill * 100)}%，还留着余量。`)
  })
  return (
    <>
      <Scene job={MELON} turns={turns} gap={0} live={live} limits preview={!lift.going} lift={lift.lift} burnt={lift.burnt} />
      <Dock>
        <Commit button="起吊" disabled={lift.going} onGo={lift.start}>
          <Turns value={turns} onChange={setTurns} disabled={lift.going} />
        </Commit>
      </Dock>
    </>
  )
}

export function WindTheCoil(p: RoundProps) {
  if (p.step > 0) return <Melon {...p} />
  return (
    <Look
      {...p}
      job={MELON}
      from={SPIKY}
      control="turns"
      enough={SPIKY_TURNS * 2 - 1}
      ask={{
        no: 2,
        question: '匝数加倍，电流的尖峰会？',
        words: { less: '消失', same: '不变', more: '更高' },
        label: `加到 ${SPIKY_TURNS * 2} 匝，看尖峰`,
        done: '匝数',
      }}
      answer={{ is: 'more', what: '更高', why: '西瓜没变，要的电流也没变。匝数多了，磁芯更早装满，线圈就拦不住电流。' }}
    />
  )
}

/* —— Round 2: the gap —— */

const CLOSED: Ghost = { turns: PIANO_TURNS, gap: 0, amps: PIANO.amps, name: '没有缝' }

function Piano({ live, win, fail, kept }: RoundProps) {
  const [gap, setGap] = useKept(kept, 'gap', 0)
  const rig = { turns: PIANO_TURNS, gap, amps: PIANO.amps }
  const trouble = troubleOf(rig, PIANO.limit)
  const lift = useLift(live, trouble === 'ripple' || trouble === 'full', () => {
    if (trouble) fail(failure(rig, PIANO.limit, trouble, BY_GAP))
    else win(`缝开了 ${gap.toFixed(2)} mm，磁芯最满 ${Math.round(view(rig).fill * 100)}%。`)
  })
  return (
    <>
      <Scene job={PIANO} turns={PIANO_TURNS} gap={gap} live={live} limits preview={!lift.going} lift={lift.lift} burnt={lift.burnt} />
      <Dock>
        <Commit button="起吊" disabled={lift.going} onGo={lift.start}>
          <Gap value={gap} onChange={setGap} disabled={lift.going} />
        </Commit>
      </Dock>
    </>
  )
}

export function CutTheCore(p: RoundProps) {
  if (p.step > 0) return <Piano {...p} />
  return (
    <Look
      {...p}
      job={PIANO}
      from={CLOSED}
      control="gap"
      enough={0.4}
      ask={{
        no: 3,
        question: '给磁芯切一条缝，磁芯会？',
        words: { more: '更容易满', same: '不变', less: '更难满' },
        label: '把缝拖宽，看磁芯',
        done: '磁芯的缝',
      }}
      answer={{ is: 'less', what: '更难满', why: '曲线立起来了，要大得多的电流才装得满。代价是线圈变弱，缝越宽，起伏越大。' }}
    />
  )
}

/* —— Round 3: another winch, no picture until it lifts —— */

export function LiftBlind({ live, win, fail, misses, kept }: RoundProps) {
  const [first] = useState(misses)
  const { turns, ...job } = NEW_JOBS[first % NEW_JOBS.length]
  const [gap, setGap] = useKept(kept, 'gap', KNOWN.gap)
  const rig = { turns, gap, amps: job.amps }
  const heavier = job.amps > KNOWN.amps
  const trouble = troubleOf(rig, job.limit)
  const lift = useLift(live, trouble === 'ripple' || trouble === 'full', () => {
    if (!trouble) return win(`${turns} 匝、${job.amps} A，你开了 ${gap.toFixed(2)} mm 的缝，磁芯最满 ${Math.round(view(rig).fill * 100)}%。`)
    const wider = heavier ? '电流大了，匝数也多了，缝要比上次宽。' : '缝太窄了，再开宽一点。'
    fail(failure(rig, job.limit, trouble, {
      ripple: heavier ? '缝开过头了，收窄一点。' : '电流小了，匝数也少了，缝要比上次窄。',
      full: wider,
      margin: wider,
    }))
  })
  return (
    <>
      <Scene job={job} turns={turns} gap={gap} live={live} limits before={lift.going || !live ? undefined : KNOWN} lift={lift.lift} burnt={lift.burnt} />
      <Dock>
        <div className="s-dock">
          <Brief
            changes={[
              { what: '电流', from: String(KNOWN.amps), to: `${job.amps} A` },
              { what: '线圈', from: String(KNOWN.turns), to: `${turns} 匝` },
            ]}
          />
          <Commit button="起吊" disabled={lift.going} onGo={lift.start}>
            <Gap label={`磁芯的缝（上次 ${KNOWN.gap.toFixed(2)}）`} value={gap} onChange={setGap} disabled={lift.going} />
          </Commit>
        </div>
      </Dock>
    </>
  )
}
