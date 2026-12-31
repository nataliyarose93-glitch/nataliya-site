import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Brief, type Change } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useDrawing } from '../kit/useDrawing'
import { useHandOver } from '../kit/useHandOver'
import { useTrial } from '../kit/useTrial'
import { SPAN } from '../pfc/physics'
import {
  AGED, CAPACITOR, CUT, FIRST, FLOOR, holdFault, KNEE, kneeFault, mostAmps, NEXT, outage, OUTAGE, OUTAGES, SINK, VOLT_SPARE, wattsAt,
  type Customer, type Outage,
} from './physics'
import { Interrupted, Sinking } from './Scene'
import { amp, kw, mf, ms } from './units'

const onEnter = (act: () => void, off: boolean) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !off) act()
}

/** What `FIRST` settles on: the current just reaches 15.5 A. */
const SETTLED = 206

function kneeFailure(knee: number, customer: Customer): Failure | undefined {
  const { watts, busy } = customer
  const most = amp(mostAmps(knee, watts))
  switch (kneeFault(knee, customer)) {
    case 'socket':
      return {
        title: '插头过热了',
        hint: `电网掉到 ${knee} V 还要给满 ${kw(watts)}，插座得给 ${most}，专用插座只有 16 A。断路器可能很久都不跳，插头和电线先烫坏，可能起火。让它在更高的电压就开始少给。`,
      }
    case 'tight':
      return { title: '离 16 A 太近', hint: `最大电流 ${most}，离 16 A 太近。电压低时，电源自己的损耗还会多一点，真的电流更大。本例要留到 15.5 A 以下，让它早一点开始少给。` }
    case 'weak':
      return {
        title: '人最多的时候没劲了',
        hint: `人最多时电网还有 ${busy} V，客户要满 ${watts} W，电源却只给得出 ${Math.round(wattsAt(busy, knee, watts))} W。真的电源会限住电流，48 V 往下掉，音响断断续续。把满功率最低电压定低一点。`,
      }
    case 'slim':
      return { title: '刚刚好，没有余量', hint: `人最多时刚刚好够，电网再低一点就没劲了。至少比 ${busy} V 再低 ${VOLT_SPARE} V。` }
  }
}

const STILL_LIVE = '停机以后，母线上还有 350 V，碰到照样致命。'
function holdFailure(farads: number, event: Outage): Failure | undefined {
  const { watts, lasts, room } = event
  const held = outage(event, farads).stop
  switch (holdFault(farads, event)) {
    case 'empty':
      return {
        title: '母线掉到 350 V，停机了',
        hint: `断电 ${ms(lasts)}，音响用着 ${kw(watts)}，${mf(farads)} ${held!.at < CUT + lasts ? `只撑了 ${Math.floor((held!.at - CUT) * 10)} ms` : '撑到来电，却没等到电网重新使上劲'}。换大一点的电容。${STILL_LIVE}`,
      }
    case 'aged':
      return { title: '新的够，旧了就不够', hint: `电容用久了会变小。本例按少 20% 算，${mf(farads)} 只剩 ${mf(farads * AGED)}，母线会掉到 350 V，停机。再大一点。${STILL_LIVE}` }
    case 'big':
      return { title: '机壳装不下', hint: `本例最多放 ${mf(room)}。电容越大越占地方，刚上电时要灌满它，那一下的电流也更大，可能烧断保险丝。留够余量就好。` }
  }
}

type ControlProps = { value: number; onChange: (v: number) => void; disabled?: boolean }
const Knee = (p: ControlProps) => (
  <Slider label="满功率最低电压" hint="再低，就少给功率" unit="V" min={KNEE[0]} max={KNEE[1]} compact {...p} />
)
/** The slider counts in mF. */
const Capacitor = ({ value, onChange, room, disabled }: ControlProps & { room: number }) => (
  <Slider label="母线电容" hint={`本例最多放 ${mf(room)}`} unit="mF" value={value} onChange={onChange} min={1} max={5.5} step={0.1} format={(v) => v.toFixed(1)} disabled={disabled} compact />
)
const inFarads = (mF: number) => Math.round(mF * 10) / 1e4

type FirstProps = RoundProps & {
  start: number
  /** Where the event begins, in half cycles. */
  from: number
  ask: { no: number; question: string; options: string[]; right: number; what: string; why: string }
  watching: string
  scene: (value: number, times: { live: boolean; shown?: number; until?: number }) => ReactNode
  control: (p: ControlProps) => ReactNode
  judge: (value: number) => Failure | undefined
  note: (value: number) => string
}

/** Guess, watch it happen, then set the one thing that decides it. */
function SeeAndSet({ start, from, ask, watching, scene, control, judge, note, win, fail, live, kept }: FirstProps) {
  const [picked, setPicked] = useKept(kept, 'picked', 0)
  const [drawn, setDrawn] = useKept(kept, 'drawn', 0)
  const [value, setValue] = useKept(kept, 'value', start)
  const shown = useDrawing(live && picked > 0 && !drawn, from, SPAN, 5, () => setDrawn(1))
  const trial = useTrial(live, 0.9, () => {
    const failure = judge(value)
    if (failure) return fail(failure)
    win(note(value))
  })
  const locked = trial.running || !drawn
  const off = locked || value === start
  const dock = useHandOver(`${picked} ${drawn}`)
  return (
    <>
      {scene(value, { live, shown, until: picked ? SPAN : from })}
      <Dock>
        <div ref={dock} tabIndex={-1} className="pfc-rows">
          {picked === 0 ? (
            <Guess no={ask.no} question={ask.question} options={ask.options.map((text, i) => ({ id: String(i + 1), text }))} onPick={(id) => setPicked(Number(id))} />
          ) : (
            <>
              {drawn ? <Verdicts items={[{ no: ask.no, right: picked === ask.right + 1, what: ask.what, why: ask.why }]} /> : <p className="pfc-tip">{watching}</p>}
              <div className="g-dock-row" onKeyDown={onEnter(trial.start, off)}>
                {control({ value, onChange: setValue, disabled: locked })}
                <button type="button" className="g-btn" disabled={off} onClick={trial.start}>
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

export const LowMains = (p: RoundProps) => (
  <SeeAndSet
    {...p}
    start={FLOOR}
    from={SINK[0]}
    ask={{
      no: 1, question: '电网电压慢慢往下掉，音响还要 3 kW。插座电流会？', options: ['变大', '不变', '变小'], right: 0,
      what: '变大', why: '功率 = 电压 × 电流。电压低了，要同样的功率，电流就得加大。让电源从某个电压起少给一点，电流就停住了。',
    }}
    watching="电网从 220 V 往下掉，音响一直要 3 kW。看紫色的电流。"
    scene={(knee, times) => <Sinking customer={FIRST} knee={knee} {...times} />}
    control={(c) => <Knee {...c} />}
    judge={(knee) => kneeFailure(knee, FIRST)}
    note={(knee) => `${knee} V 以上给满 3 kW，再低就少给，最大电流 ${amp(mostAmps(knee, FIRST.watts))}。`}
  />
)

export const HoldUp = (p: RoundProps) => (
  <SeeAndSet
    {...p}
    start={1.2}
    from={CUT}
    ask={{
      no: 3, question: `电网突然断了 ${ms(OUTAGE.lasts)}，音响还在响。母线会？`, options: ['马上到 0', '不变', '往下掉'], right: 2,
      what: '往下掉', why: '电网不给了，音响用的电全从电容里掏。电容越大，掉得越慢。',
    }}
    watching="电网断了，音响还在用 3 kW。看母线往哪走。"
    scene={(c, times) => <Interrupted event={OUTAGE} farads={inFarads(c)} {...times} />}
    control={(c) => <Capacitor {...c} room={OUTAGE.room} />}
    judge={(c) => holdFailure(inFarads(c), OUTAGE)}
    note={(c) => `音响 3 kW，断电 ${ms(OUTAGE.lasts)}，${mf(inFarads(c))} 撑得住，旧了少 20% 也撑得住。`}
  />
)

/* —— Round 3: another customer. Decide first, and only then see —— */

type DecideProps = RoundProps & {
  start: number
  changes: Change[]
  tip: string
  scene: (value: number, times: { live: boolean; shown?: number; waiting?: boolean }) => ReactNode
  control: (p: ControlProps) => ReactNode
  judge: (value: number) => Failure | undefined
  why: (value: number) => string
  last: boolean
}

function Decide({ step, start, changes, tip, scene, control, judge, why, last, nextStep, win, fail, live, kept }: DecideProps) {
  const [value, setValue] = useKept(kept, `value-${step}`, start)
  const [phase, setPhase] = useState<'edit' | 'run' | 'done'>('edit')
  const shown = useDrawing(live && phase === 'run', 0, SPAN, 5, () => {
    const failure = judge(value)
    if (failure) return fail(failure)
    setPhase('done')
  })
  const dock = useHandOver(phase, step > 0)
  const run = () => setPhase('run')
  return (
    <>
      {scene(value, { live, shown, waiting: phase === 'edit' && live })}
      <Dock>
        <div ref={dock} tabIndex={-1} className="pfc-rows">
          {phase === 'done' ? (
            <div className="g-dock-row">
              <p className="pfc-tip is-why" role="status">{why(value)}</p>
              <button type="button" className="g-btn" data-main-control onClick={() => (last ? win() : nextStep())}>
                {last ? '完成' : '下一个'}
              </button>
            </div>
          ) : (
            <>
              <div className="pfc-plan">
                <Brief changes={changes} />
                <p className="pfc-tip">{tip}</p>
              </div>
              <div className="g-dock-row" onKeyDown={onEnter(run, phase === 'run')}>
                {control({ value, onChange: setValue, disabled: phase === 'run' })}
                <button type="button" className="g-btn" disabled={phase === 'run'} onClick={run}>
                  开始
                </button>
              </div>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

const bare = (watts: number) => (watts / 1000).toFixed(1)
const OLD_KNEE = { customer: FIRST, knee: SETTLED }
const OLD_OUTAGE = { event: OUTAGE, farads: CAPACITOR }

export const NextCustomer = (p: RoundProps) => (p.step === 0 ? <OtherKnee key="knee" {...p} /> : <OtherOutage key="outage" {...p} />)

/** Another try gets other numbers, so what carries over is the reasoning and not the slider position. */
const useVariant = <T,>(variants: T[], misses: number) => useState(() => variants[misses % variants.length])[0]

function OtherKnee(p: RoundProps) {
  const customer = useVariant(NEXT, p.misses)
  return (
    <Decide
      {...p}
      last={false}
      start={SETTLED}
      changes={[{ what: '用电', from: bare(FIRST.watts), to: kw(customer.watts) }, { what: '人最多时', from: `${FIRST.busy}`, to: `${customer.busy} V` }]}
      tip="插座还是 16 A。先定好再开始。"
      scene={(knee, times) => <Sinking customer={customer} knee={knee} old={OLD_KNEE} {...times} />}
      control={(c) => <Knee {...c} />}
      judge={(knee) => kneeFailure(knee, customer)}
      why={(knee) => `用电少了，同样的电压要的电流就小，所以可以到 ${knee} V 才开始少给。最大电流 ${amp(mostAmps(knee, customer.watts))}，比 ${customer.busy} V 也低出了余量。`}
    />
  )
}

function OtherOutage(p: RoundProps) {
  const event = useVariant(OUTAGES, p.misses)
  return (
    <Decide
      {...p}
      last
      start={CAPACITOR * 1000}
      changes={[
        { what: '断电', from: `${OUTAGE.lasts * 10}`, to: ms(event.lasts) },
        { what: '用电', from: bare(OUTAGE.watts), to: kw(event.watts) },
      ]}
      tip="机壳大了一点。先定好再开始。"
      scene={(c, times) => <Interrupted event={event} farads={inFarads(c)} old={OLD_OUTAGE} {...times} />}
      control={(c) => <Capacitor {...c} room={event.room} />}
      judge={(c) => holdFailure(inFarads(c), event)}
      why={(c) => `要掏的电 = 用电 × 断电的时间。断得久了，电容就要跟着加大：${mf(inFarads(c))} 撑得过 ${ms(event.lasts)}，旧了少 20% 也还行。`}
    />
  )
}
