import { useMemo, useState } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Trial } from '../kit/Trial'
import { useHandOn } from '../kit/useHandOn'
import { at, breaksAt, GAP, gapOf, HEAT, KNOWN, LOWEST, NEW_JOBS, PEAK, QUIET, RANGE, resultOf, troubleOf, type Job, type Result, type Trouble, type Watched } from './jobs'
import { GATE_BREAKS } from './physics'
import { Scene } from './Scene'
import { volts, type Ghost } from './waves'

type Control = { value: number; onChange: (v: number) => void; disabled?: boolean; label?: string }
const Ohms = ({ label = '栅极电阻', ...rest }: Control) => (
  <Slider label={label} hint="驱动和栅极之间" unit="Ω" min={RANGE.ohms[0]} max={RANGE.ohms[1]} compact {...rest} />
)
const Wait = (p: Control) => (
  <Slider label="等待时间" hint="关上管，到开下管" unit="ns" min={RANGE.dead[0]} max={RANGE.dead[1]} step={2} compact {...p} />
)
const Below = (p: Control) => (
  <Slider label="关着时的负压" hint="驱动把栅极压到多低" unit="V" min={RANGE.below[0]} max={RANGE.below[1]} step={0.5} format={(v) => `${v ? '−' : ''}${v.toFixed(1)}`} compact {...p} />
)
const useResult = (job: Job): Result => {
  const { ohms, dead, below, wake, bus, loop } = job.setting
  const { khz } = job
  return useMemo(() => resultOf({ setting: { ohms, dead, below, wake, bus, loop }, khz }), [ohms, dead, below, wake, bus, loop, khz])
}

/* —— Round 1: guess, then watch —— */

type Climb = 'straight' | 'rests' | 'jumps'
type Spike = 'higher' | 'same' | 'lower'
const CLIMBS: { id: Climb; text: string }[] = [{ id: 'straight', text: '一路升上去' }, { id: 'rests', text: '半路停一下' }, { id: 'jumps', text: '一下到顶' }]
const SPIKES: { id: Spike; text: string }[] = [{ id: 'higher', text: '更高' }, { id: 'same', text: '不变' }, { id: 'lower', text: '更低' }]
const FIRST_OHMS = RANGE.ohms[1]
const FIRST_LOOK: Ghost = { result: resultOf(at({ ohms: FIRST_OHMS })), name: '原来' }

export function Watch({ win, live }: RoundProps) {
  const [ohms, setOhms] = useState<number>(FIRST_OHMS)
  const [climb, setClimb] = useState<Climb>()
  const [spike, setSpike] = useState<Spike>()
  const [seen, setSeen] = useState(false)
  const dock = useHandOn(spike ? 2 : climb ? 1 : 0)
  const result = useResult(at({ ohms }))
  const change = (v: number) => {
    setOhms(v)
    if (v <= RANGE.ohms[0] + 1) setSeen(true)
  }
  return (
    <>
      <Scene result={result} live={live} view="near" hidden={!climb} ghost={ohms === FIRST_OHMS ? undefined : FIRST_LOOK} />
      <Dock>
        <div ref={dock} className="br-dock">
          {!climb ? (
            <Guess key="climb" no={1} question="下管接通时，栅极电压会？" options={CLIMBS} onPick={setClimb} />
          ) : !spike ? (
            <Guess key="spike" no={2} question="电阻调小，上管的最高电压会？" options={SPIKES} onPick={setSpike} />
          ) : (
            <>
              <Ohms label={seen ? '栅极电阻' : '慢慢拖到最左边，看换手'} value={ohms} onChange={change} />
              {seen ? (
                <div className="g-dock-row">
                  <Verdicts
                    items={[
                      { no: 1, right: climb === 'rests', what: '半路停一下', why: '驱动送来的电荷，都拿去让中点掉下来了。' },
                      { no: 2, right: spike === 'higher', what: '更高', why: '电阻小，换手快。电流变得太猛，走线会顶出尖峰。太高就会击穿、炸裂，下一轮来压住它。' },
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

/* —— Rounds 2 and 3: choose and commit —— */

const watts = (w: number) => `${w.toFixed(1)} W`
const BLAST = '真的管子会当场炸裂，碎片和电弧会伤人。'

const reasons: Record<Trouble, (r: Result) => Failure> = {
  both: ({ film }) => ({
    title: '两只一起通，短路炸了',
    hint: `上管还没关断，下管就通了，${film.setting.bus} V 母线直接短路。${BLAST}等久一点再开下管。`,
  }),
  lifted: ({ film }) => ({
    title: '上管被顶开，短路炸了',
    hint: `中点猛掉，把上管的栅极顶到 ${volts(film.bump)}，过了门槛 ${film.setting.wake} V。本该关着的也通了，母线短路。${BLAST}关着时再压低一点。`,
  }),
  pierced: ({ film }) => ({
    title: '栅极击穿了',
    hint: `关着时压到 −${film.setting.below} V，中点一升又往下拉，冲到 ${volts(film.dip)}。这只管子的栅极，一瞬间也只受得住 −${-GATE_BREAKS} V。栅极坏了就关不住，会短路炸裂。少压一点。`,
  }),
  spike: ({ film }) => ({
    title: '耐压的余量用光了',
    hint: `换手太快，走线顶出尖峰，上管要扛 ${film.peak.toFixed(0)} V，本例最多 ${PEAK} V。再高一点就会击穿、炸裂伤人。栅极电阻大一点。`,
  }),
  hot: (r) => ({
    title: '太热，管子烧坏了',
    hint: `两只一共发热 ${watts(r.watts)}，本例最多 ${HEAT} W。换手太慢，电压和电流同时在的时间太长。真的管子会烧坏、炸裂，甚至起火。栅极电阻小一点。`,
  }),
  narrow: (r) => ({
    title: '空档太短',
    hint: `空档只有 ${gapOf(r)} ns，本例至少 ${GAP[0]} ns。上管的栅极还没放完，中点一掉，就被顶到 ${volts(r.film.bump)}，离门槛 ${r.film.setting.wake} V 太近。驱动慢一点点，就会短路炸裂。等久一点。`,
  }),
  wide: (r) => ({
    title: '空档太长',
    hint: `空档有 ${gapOf(r)} ns，本例最多 ${GAP[1]} ns。这段时间电流走二极管，白白发热，送出去的电也变少。真机会更烫。少等一点。`,
  }),
  restless: ({ film }) => ({
    title: '差一点就被顶开',
    hint: `上管的栅极顶到 ${volts(film.bump)}，门槛是 ${film.setting.wake} V，本例要留 ${QUIET} V。管子再热一点，或者换一只，就会被顶开，短路炸裂。再压低一点。`,
  }),
  deep: ({ film }) => ({
    title: '负压压得太深',
    hint: `栅极冲到 ${volts(film.dip)}，本例最低 ${volts(LOWEST)}。离击穿太近，长期这样压着也会伤栅极。栅极坏了，管子关不住，会短路炸裂。少压一点。`,
  }),
}
const judge = (r: Result, watched: Watched): Failure | undefined => {
  const trouble = troubleOf(r, watched)
  if (watched === 'gap' && trouble === 'lifted')
    return {
      title: '空档太短，上管被顶开',
      hint: `空档只有 ${gapOf(r)} ns，上管栅极里的电荷还没放完。中点一掉，又把它顶到 ${volts(r.film.bump)}，过了门槛 ${r.film.setting.wake} V，母线短路。${BLAST}等久一点。`,
    }
  return trouble && reasons[trouble](r)
}
/** A leg that breaks always gets time to be seen. */
const secondsFor = (r: Result, watched: Watched, seconds: number) => {
  const trouble = troubleOf(r, watched)
  return trouble === 'hot' || breaksAt(r, trouble) !== undefined ? 2.3 : seconds
}

export function Tune(p: RoundProps) {
  return p.step === 0 ? <TuneSpeed {...p} /> : <TuneWait {...p} />
}

const FAST: Ghost = { result: resultOf(at({ ohms: 5 })), name: '5 Ω' }
function TuneSpeed(p: RoundProps) {
  const [ohms, setOhms] = useKept(p.kept, 'ohms', 5)
  const result = useResult(at({ ohms }))
  return (
    <Trial
      round={p}
      judge={() => judge(result, 'speed')}
      button="就用它"
      seconds={secondsFor(result, 'speed', 1)}
      last={false}
      scene={(running) => (
        <Scene key={String(running)} result={result} live={p.live} view="close" watched="speed" trial={running} ghost={ohms === 5 ? undefined : FAST} />
      )}
    >
      {(locked) => <Ohms value={ohms} onChange={setOhms} disabled={locked} />}
    </Trial>
  )
}

type Early = 'faster' | 'short' | 'same'
const EARLIES: { id: Early; text: string }[] = [{ id: 'faster', text: '更省时间' }, { id: 'short', text: '两只一起通' }, { id: 'same', text: '没影响' }]
const FIRST_WAIT = 40
const SOON: Ghost = { result: resultOf(at({ dead: FIRST_WAIT * 1e-9 })), name: `等 ${FIRST_WAIT} ns` }

function TuneWait(p: RoundProps) {
  const [ns, setNs] = useKept(p.kept, 'wait', FIRST_WAIT)
  const [picked, pick] = useKept(p.kept, 'guess', -1)
  const [seen, see] = useKept(p.kept, 'seen', 0)
  const guess = EARLIES[picked]?.id
  // Until the guess the wait is long enough, so that the screen doesn't give the answer away.
  const result = useResult(at({ dead: (guess ? ns : KNOWN.setting.dead * 1e9) * 1e-9 }))
  return (
    <Trial
      round={p}
      judge={() => judge(result, 'gap')}
      button="就用它"
      seconds={secondsFor(result, 'gap', 1)}
      last
      note={`${KNOWN.setting.ohms} Ω，等 ${ns} ns：空档 ${gapOf(result)} ns，最高 ${result.film.peak.toFixed(0)} V，发热 ${watts(result.watts)}。`}
      scene={(running) => (
        <Scene key={String(running)} result={result} live={p.live} view="wide" watched="gap" trial={running} ghost={!guess || ns === FIRST_WAIT ? undefined : SOON} />
      )}
      guess={guess ? null : (
        <Guess no={1} question="上管刚收到关断，马上开下管，会？" options={EARLIES} onPick={(id) => pick(EARLIES.findIndex((o) => o.id === id))} />
      )}
    >
      {(locked) => (
        <>
          <Wait
            value={ns}
            onChange={(v) => {
              setNs(v)
              see(1)
            }}
            disabled={locked}
          />
          {seen || p.misses ? (
            <Verdicts items={[{ no: 1, right: guess === 'short', what: '两只一起通', why: '栅极里的电荷要时间放掉，上管没那么快关断。' }]} />
          ) : null}
        </>
      )}
    </Trial>
  )
}

const LAST_TIME: Ghost = { result: resultOf(KNOWN), name: '上次' }

export const Hold = (p: RoundProps) => <HoldStep key={p.step} {...p} />

function HoldStep(p: RoundProps) {
  const { step, misses, kept } = p
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const job = NEW_JOBS[step][first % 2]
  // The negative voltage that held the hot chip stays, and is still needed.
  const [below, setBelow] = useKept(kept, 'below', 0)
  const [ohms, setOhms] = useKept(kept, 'ohms', KNOWN.setting.ohms)
  const result = useResult(at({ below, ohms }, job))
  const faster = step === 1
  const { wake, loop } = job.setting
  return (
    <Trial
      round={p}
      judge={() => judge(result, 'gate')}
      button="启动"
      seconds={secondsFor(result, 'gate', 5)}
      last={step === NEW_JOBS.length - 1}
      note={`${ohms} Ω，关着时 −${below} V：上管顶到 ${volts(result.film.bump)}，最高 ${result.film.peak.toFixed(0)} V，发热 ${watts(result.watts)}。`}
      scene={(running) => (
        <Scene key={String(running)} result={result} live={p.live} view="twice" watched="gate" powered={running} trial={running} ghost={LAST_TIME} />
      )}
    >
      {(locked) => (
        <>
          <Brief
            changes={
              faster
                ? [
                    { what: '频率', from: String(KNOWN.khz), to: `${job.khz} kHz` },
                    { what: '走线电感', from: String(KNOWN.setting.loop * 1e9), to: `${Math.round(loop * 1e9)} nH` },
                  ]
                : [{ what: '管子', from: '凉', to: '热' }, { what: '门槛', from: String(KNOWN.setting.wake), to: `${wake} V` }]
            }
          />
          {faster ? (
            <div className="br-pair">
              <Ohms value={ohms} onChange={setOhms} disabled={locked} />
              <Below value={below} onChange={setBelow} disabled={locked} />
            </div>
          ) : (
            <Below value={below} onChange={setBelow} disabled={locked} />
          )}
        </>
      )}
    </Trial>
  )
}
