import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts, type Verdict } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import { cycleOf, shorts, switching, type Setting } from './cycle'
import { Hill } from './Hill'
import { Scene } from './Scene'
import {
  CALLS, CLEAR, edgeOf, FALLEN, FARADS, FIRST_JOB, HERTZ, HIGH, lineAbove, NEW_JOBS, outcomeOf, slipOf, tooLow, voltsAt,
  type Job, type Outcome, type Slip, type Trouble,
} from './tasks'

const kilo = (f: number) => (f / 1e3).toFixed(0)
const nano = (c: number) => (c * 1e9).toFixed(0)
const ROOM = Math.round((CLEAR - 1) * 100)
/** How far above the dangerous side. */
const above = (f: number, edge: number) => {
  const percent = Math.floor((f / edge - 1) * 100)
  return percent < 1 ? '不到 1%' : ` ${percent}%`
}

type ControlProps = { value: number; onChange: (v: number) => void; disabled?: boolean; label?: string }
const Frequency = ({ label = '开关频率', ...p }: ControlProps) => (
  <Slider label={label} hint="往左更慢，往右更快" unit="kHz" min={HERTZ[0]} max={HERTZ[1]} log format={kilo} compact {...p} />
)
const Capacitor = (p: ControlProps) => (
  <Slider label="谐振电容" hint="和左边的线圈串在一起" unit="nF" min={FARADS[0]} max={FARADS[1]} log format={nano} compact {...p} />
)

/** The button just pressed is gone, so hand the keyboard on to what replaced it. */
function useHandOn(stage: number) {
  const dock = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (stage > 0) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [stage])
  return dock
}
/** Enter on a slider commits. */
const onEnter = (act: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement) act()
}

/* —— Round 1: guess, then watch —— */

type Fate = 'stays' | 'leaks' | 'gone'
type Rest = 'none' | 'half' | 'all'
const FATES: { id: Fate; text: string }[] = [{ id: 'stays', text: '一直留着' }, { id: 'leaks', text: '慢慢漏掉' }, { id: 'gone', text: '一下降到 0' }]
const RESTS: { id: Rest; text: string }[] = [
  { id: 'none', text: '还是 0' }, { id: 'half', text: '剩一半' }, { id: 'all', text: `${FALLEN.vbus} V 都在` },
]

export function Watch({ win, live }: RoundProps) {
  const [f, setF] = useState(FALLEN.f)
  const [fate, setFate] = useState<Fate>()
  const [rest, setRest] = useState<Rest>()
  const [seen, setSeen] = useState(false)
  const dock = useHandOn(rest ? 2 : fate ? 1 : 0)
  const setting = { ...FALLEN, f }
  const change = (v: number) => {
    setF(v)
    if (switching(cycleOf({ ...FALLEN, f: v })) === 'hard') setSeen(true)
  }
  return (
    <>
      <Scene key={fate ? 'whole' : 'half'} setting={setting} live={live} load="lamp" half={!fate} hill={<Hill main={{ setting }} danger={seen} />} />
      <Dock>
        <div ref={dock} className="llc-dock">
          {!fate ? (
            <Guess key="fate" no={2} question={`左上一断开，左下两端的 ${FALLEN.vbus} V 会？`} options={FATES} onPick={setFate} />
          ) : !rest ? (
            <Guess key="rest" no={3} question="频率降过山顶，左下接通前，两端还剩？" options={RESTS} onPick={setRest} />
          ) : (
            <>
              <Frequency label={seen ? '开关频率' : '往左拖，拖过山顶'} value={f} onChange={change} />
              {seen ? (
                <div className="g-dock-row">
                  <Verdicts
                    items={[
                      { no: 2, right: fate === 'gone', what: '一下降到 0', why: '线圈里的电流停不下来，把它拉下去了。' },
                      { no: 3, right: rest === 'all', what: `还有 ${FALLEN.vbus} V`, why: '电流提前倒流，拉反了。真机的管子可能炸裂伤人。' },
                    ]}
                  />
                  <button type="button" className="g-btn" onClick={() => win()}>看懂了</button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

/* —— Round 2: the player does the work of the control chip —— */

const slips: Record<Slip, (s: Setting) => Failure> = {
  hard: (s) => !shorts(cycleOf(s), s.vbus) ? {
    title: '太靠近山顶，电压没拉到 0',
    hint: `还有 ${cycleOf(s).left.toFixed(0)} V 就接通，每次接通都白白发热。山顶就在旁边，母线再低一点、用电再多一点，就会翻过去，真机上管子可能当场炸裂。频率要高过 ${kilo(edgeOf(s))} kHz，还要留余量。`,
  } : ({
    title: '翻过山顶，管子炸了',
    hint: `还有 ${cycleOf(s).left.toFixed(0)} V 就接通，上下两只管子像短路一样，冲出大电流。真机上可能当场炸裂，碎片会伤人。频率要高过 ${lineAbove(s.f, edgeOf(s))} kHz，还要留余量。`,
  }),
  low: (s) => ({
    title: '输出太低，基站断电',
    hint: `只有 ${voltsAt(s).toFixed(1)} V。在山顶右边，频率降一点，输出就升一点。真机停下以后，母线上往往还有两三百伏，不能碰。`,
  }),
  high: (s) => ({
    title: '输出太高',
    hint: `到了 ${voltsAt(s).toFixed(1)} V，超过本例的 ${HIGH} V。频率调高一点。真机会保护关机；要是保护没起作用，后面的设备会烧坏，甚至起火。`,
  }),
}

type Way = 'lower' | 'stay' | 'higher'
const WAYS: { id: Way; text: string }[] = [{ id: 'lower', text: '往低调' }, { id: 'stay', text: '不用动' }, { id: 'higher', text: '往高调' }]

/** Each step starts from its own frequency, not from where the last one ended. */
export const Steady = (p: RoundProps) => <SteadyStep key={p.step} {...p} />

function SteadyStep({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const { world, from } = CALLS[step]
  const [f, setF] = useKept(kept, `f${step}`, from)
  const [picked, pick] = useKept(kept, 'way', -1)
  const way = WAYS[picked]?.id
  const setting = { ...world, f, cr: FALLEN.cr }
  const slip = slipOf(setting)
  const trial = useTrial(live, slip === 'hard' ? 3 : 1.2, () => {
    if (slip) return fail(slips[slip](setting))
    if (step < CALLS.length - 1) return nextStep()
    win(`停电时你调到 ${kilo(kept.get('f0') ?? f)} kHz，来电后又调回 ${kilo(f)} kHz。`)
  })
  const dock = useHandOn(way ? step + 1 : 0)
  const verdict: Verdict = { no: 3, right: way === 'lower', what: '往低调', why: '在山顶右边，频率低一点，输出就高一点。' }
  return (
    <>
      <Scene
        key={`${step} ${trial.running}`}
        setting={setting}
        live={live}
        load="mast"
        trial={trial.running}
        hill={<Hill main={{ setting }} limits danger />}
      />
      <Dock>
        <div ref={dock} className="llc-dock" onKeyDown={onEnter(() => way && !trial.running && trial.start())}>
          {!way ? (
            <Guess no={3} question={`母线掉到 ${world.vbus} V，输出不够了。频率往哪边调？`} options={WAYS} onPick={(id) => pick(WAYS.findIndex((o) => o.id === id))} />
          ) : (
            <>
              <p className="llc-fact">
                {step ? `母线回到 ${world.vbus} V，用电只剩一成。` : null}
                输出要进绿带，别翻过山顶。
              </p>
              <Frequency value={f} onChange={setF} disabled={trial.running} />
              {step === 0 && f !== from ? <Verdicts items={[verdict]} /> : null}
              <button type="button" className="g-btn" disabled={trial.running} onClick={trial.start}>就用它</button>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

/* —— Round 3: a chip finds the frequency, the player picks the capacitor —— */

const troubles: Record<Trouble, (o: Outcome, job: Job) => Failure> = {
  over: ({ outage: s, edge }) => !shorts(cycleOf(s), s.vbus) ? {
    title: '太靠近山顶，电压没拉到 0',
    hint: `这颗电容把山搬到了右边，${tooLow(s.f, edge)}。还有 ${cycleOf(s).left.toFixed(0)} V 就接通，每次都白白发热。再往左一点就翻过山顶，真机上管子可能当场炸裂伤人。换大一点的电容。`,
  } : ({
    title: '翻过山顶，管子炸了',
    hint: `这颗电容把山搬到了右边，低于 ${kilo(edge)} kHz 就危险，芯片却降到了 ${kilo(s.f)} kHz。真机上，上下两只管子像短路一样，可能当场炸裂伤人。换大一点的电容。`,
  }),
  low: ({ outage: s }, job) => ({
    title: '输出撑不住，基站断电',
    hint: `芯片最低只能到 ${kilo(job.fMin)} kHz，输出只有 ${voltsAt(s).toFixed(1)} V。换小一点的电容，山会往右挪。真机停下以后，母线上往往还有两三百伏，不能碰。`,
  }),
  near: ({ outage: s, edge }) => ({
    title: '离危险区太近',
    hint: `芯片停在 ${kilo(s.f)} kHz，只高出${above(s.f, edge)}，本例要留 ${ROOM}%。真机的母线可能更低，用电可能更多，电容也有误差，一翻过去管子就可能炸裂。换大一点的电容，山会往左挪。`,
  }),
  high: ({ night: s }, job) => ({
    title: '深夜输出太高',
    hint: `芯片最高只能到 ${kilo(job.fMax)} kHz，输出还有 ${voltsAt(s).toFixed(1)} V。换大一点的电容，山会往左挪。真机会保护关机，不然后面的设备会烧坏。负载很轻时，真机还可以间歇工作。`,
  }),
}

type Side = 'left' | 'stay' | 'right'
const SIDES: { id: Side; text: string }[] = [{ id: 'left', text: '往左' }, { id: 'stay', text: '不动' }, { id: 'right', text: '往右' }]
const START = 70e-9

export const Swap = (p: RoundProps) => <SwapStep key={p.step} {...p} />

function SwapStep({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [set] = useState(misses % 2)
  const hinted = step === 0
  const jobs = [[FIRST_JOB, FIRST_JOB], ...NEW_JOBS]
  const job = jobs[step][set]
  /** What the player solved last, which is also where the slider still stands. */
  const oldJob = hinted ? undefined : jobs[step - 1][kept.get('set') ?? 0]
  const oldCr = kept.get(`cr${step - 1}`) ?? START
  const last = useMemo(() => oldJob && { setting: outcomeOf(oldCr, oldJob).outage, name: '上次' }, [oldCr, oldJob])
  const [cr, setCr] = useKept(kept, `cr${step}`, oldCr)
  const [picked, pick] = useKept(kept, 'side', -1)
  const side = SIDES[picked]?.id
  const [leg, setLeg] = useState<'outage' | 'night'>('outage')
  const outcome = useMemo(() => outcomeOf(cr, job), [cr, job])
  const { trouble, outage, night } = outcome
  const judge = () => {
    if (trouble) return fail(troubles[trouble](outcome, job))
    setLeg('outage')
    if (step < NEW_JOBS.length) {
      kept.set(`cr${step}`, cr)
      kept.set('set', set)
      return nextStep()
    }
    win(`你选了 ${nano(cr)} nF：停电时 ${kilo(outage.f)} kHz，深夜 ${kilo(night.f)} kHz，离危险区还有${above(outage.f, outcome.edge)}。`)
  }
  const quiet = useTrial(live, 2.2, judge)
  const trial = useTrial(live, trouble === 'over' ? 3 : 2.4, () => {
    if (trouble && trouble !== 'high') return judge()
    setLeg('night')
    quiet.start()
  })
  const dock = useHandOn(side ? 1 : 0)
  const going = trial.running || quiet.running
  const running = going || hinted || !live
  const setting = leg === 'night' ? night : outage
  const asked = hinted && !side
  const changes = [
    { what: '停电时母线', from: String(oldJob?.outage), to: `${job.outage} V` },
    { what: '芯片最低', from: kilo(oldJob?.fMin ?? 0), to: `${kilo(job.fMin)} kHz` },
  ].filter((c) => !c.to.startsWith(`${c.from} `))
  return (
    <>
      <Scene
        key={`${step} ${leg} ${going}`}
        setting={setting}
        live={live}
        load="mast"
        trial={going}
        idle={running || !last ? undefined : { ...last, bus: 400 }}
        hill={
          <Hill
            main={{ setting, name: leg === 'night' ? '深夜' : '停电' }}
            other={hinted && !going ? { setting: night, name: '深夜' } : undefined}
            old={running ? undefined : last}
            idle={!running}
            chip={job}
            limits
            danger
          />
        }
      />
      <Dock>
        <div ref={dock} className="llc-dock" onKeyDown={onEnter(() => !asked && !going && trial.start())}>
          {asked ? (
            <Guess no={3} question="电容换大，整座山往哪边挪？" options={SIDES} onPick={(id) => pick(SIDES.findIndex((o) => o.id === id))} />
          ) : (
            <>
              {hinted ? (
                <p className="llc-fact">停电和深夜都要进绿带，停电时离危险区至少 {ROOM}%。</p>
              ) : (
                <Brief changes={changes} />
              )}
              <Capacitor value={cr} onChange={setCr} disabled={going} />
              {hinted && cr !== START ? (
                <Verdicts items={[{ no: 3, right: side === 'left', what: '往左', why: '电容大，充放得慢，来回得也慢，频率就低。' }]} />
              ) : null}
              <button type="button" className="g-btn" disabled={going} onClick={trial.start}>{hinted ? '就用它' : '启动'}</button>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}
