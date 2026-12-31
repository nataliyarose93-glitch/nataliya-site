import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import { Climb, Fall, Needs } from './Panels'
import { SERIES } from './physics'
import { Scene } from './Scene'
import {
  DEGREES, FIRST_JOB, FROM, GAPS, held, HENRIES, HIGH, LIMIT, LOW, missOf, MOST, NEW_JOBS, NIGHTS, outcomeOf, PLENTY, SOFT_VOLTS, SPARE, turned,
  type Job, type Miss, type Outcome, type Trouble,
} from './tasks'

const micro = (l: number) => (l * 1e6 < 9.95 ? (l * 1e6).toFixed(1) : (l * 1e6).toFixed(0))
const EXTRA = Math.round((PLENTY - 1) * 100)
/** How much more than enough, rounded down so that it never looks better than it is. */
const extra = (plenty: number) => Math.floor((plenty - 1) * 100)

type ControlProps = { value: number; onChange: (v: number) => void; disabled?: boolean }
const Shift = (p: ControlProps) => <Slider compact label="移相角" hint="右边比左边晚多少" unit="°" min={DEGREES[0]} max={DEGREES[1]} {...p} />
const Gap = (p: ControlProps) => <Slider compact label="空档" hint="从一只关严，到另一只接通" unit="ns" min={GAPS[0]} max={GAPS[1]} step={5} {...p} />
const Coil = (p: ControlProps) => <Slider compact label="串联线圈" hint="和变压器左边串在一起" unit="µH" min={HENRIES[0]} max={HENRIES[1]} log format={micro} {...p} />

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

/* —— Round 1: guess, then turn —— */

type Fate = 'stops' | 'circles' | 'back'
type Way = 'lower' | 'same' | 'higher'
const FATES: { id: Fate; text: string }[] = [{ id: 'stops', text: '马上停' }, { id: 'circles', text: '接着转圈' }, { id: 'back', text: '倒着流' }]
const WAYS: { id: Way; text: string }[] = [{ id: 'lower', text: '变低' }, { id: 'same', text: '不变' }, { id: 'higher', text: '变高' }]

export function Watch({ win, live }: RoundProps) {
  const [degrees, setDegrees] = useState(FROM)
  const [fate, setFate] = useState<Fate>()
  const [way, setWay] = useState<Way>()
  const dock = useHandOn(way ? 2 : fate ? 1 : 0)
  const cycle = turned(degrees)
  const good = cycle.volts >= LOW && cycle.volts <= HIGH
  return (
    <>
      <Scene
        key={fate ? 'whole' : 'half'}
        cycle={cycle}
        view="push"
        live={live}
        load="lamp"
        happy={good}
        half={!fate}
        panel={<Climb degrees={degrees} cycle={cycle} secret={!way} />}
      />
      <Dock>
        <div ref={dock} className="ps-dock">
          {!fate ? (
            <Guess key="fate" no={3} question="接着，右下断开、右上接通，左边不动。电流会？" options={FATES} onPick={setFate} />
          ) : !way ? (
            <Guess key="way" no={4} question="右边再晚一点换手，输出会？" options={WAYS} onPick={setWay} />
          ) : (
            <>
              <Shift value={degrees} onChange={setDegrees} />
              <div className="g-dock-row">
                {degrees === FROM ? <p className="ps-fact">拖动滑块，让输出进绿带。</p> : (
                  <Verdicts
                    items={[
                      { no: 3, right: fate === 'circles', what: '接着转圈', why: '两头接在同一边，没人推，线圈里的电流又停不下来。' },
                      { no: 4, right: way === 'higher', what: '变高', why: '右边换得晚，同色的时间就长，推得久。' },
                    ]}
                  />
                )}
                <button type="button" className="g-btn" disabled={!good} onClick={() => win(`错开 ${degrees}°，输出 ${cycle.volts.toFixed(1)} V。`)}>
                  {good ? '看懂了' : cycle.volts > HIGH ? '太高了' : '还不够'}
                </button>
              </div>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

/* —— Round 2: a chip holds the output, the player sets the dead time —— */

const SHOOT = '真机上，空档太短更危险：上管还没关严，下管就通了，母线直接短路，可能当场炸裂。'
const misses: Record<Miss, (left: number) => Failure> = {
  short: (v) => ({ title: '还没到 0 就接通了', hint: `左边还有 ${v.toFixed(0)} V 就接通，每次都白白发热，剩得越多越热。空档放长一点。${SHOOT}` }),
  long: (v) => ({ title: '到了 0，又弹回去了', hint: `空档太长，线圈里的电流用完，左边又升回 ${v.toFixed(0)} V 才接通，白白发热。空档缩短一点。但别短到上下同时通，真机上可能当场炸裂。` }),
  through: () => ({ title: '弹回到底，上下直通', hint: '空档太长，电流倒过来，刚断开的那只管子，自带的二极管又通了。这时另一只接通，二极管来不及关断，母线就像短路一样。真机上可能当场炸裂伤人。空档缩短一点。' }),
  'edge-short': () => ({ title: '踩着线，没留余量', hint: `刚到 0 就接通了，本例前后各要留 ${SPARE} ns。空档再放长一点。真机还要按最慢的关断时间、温度和管子的差别来定，不然上下可能同时通，当场炸裂。` }),
  'edge-long': () => ({ title: '踩着线，没留余量', hint: `再晚一点就弹回去了，本例前后各要留 ${SPARE} ns。空档再缩短一点。真机还要按温度和管子的差别来定。` }),
}
type Side = 'left' | 'right' | 'both'
const SIDES: { id: Side; text: string }[] = [{ id: 'left', text: '左边' }, { id: 'right', text: '右边' }, { id: 'both', text: '一起' }]
const DAY = { load: 1, series: SERIES }
const FIRST_GAP = 100

export const Land = (p: RoundProps) => <LandStep key={p.step} {...p} />

function LandStep({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const before = step ? (kept.get(`gap${step - 1}`) ?? FIRST_GAP) : FIRST_GAP
  const [nanos, setNanos] = useKept(kept, `gap${step}`, before)
  const [picked, pick] = useKept(kept, 'side', -1)
  const side = SIDES[picked]?.id
  const night = NIGHTS[step]
  const cycle = held(nanos, side ? night : DAY)
  const miss = missOf(nanos, night)
  const trial = useTrial(live, 3, () => {
    if (miss) return fail(misses[miss](cycle.leftOver))
    kept.set(`gap${step}`, nanos)
    if (step < NIGHTS.length - 1) return nextStep()
    win(`第一台你留了 ${kept.get('gap0')} ns，第二台 ${nanos} ns。`)
  })
  const dock = useHandOn(side ? step + 1 : 0)
  return (
    <>
      <Scene
        key={`${step} ${side ? 'night' : 'day'} ${trial.running}`}
        cycle={cycle}
        view="swing"
        live={live}
        load="mast"
        happy={cycle.leftOver < SOFT_VOLTS && cycle.rightOver < SOFT_VOLTS}
        trial={trial.running || Boolean(side)}
        panel={<Fall cycle={cycle} nanos={nanos} />}
      />
      <Dock>
        <div ref={dock} className="ps-dock" onKeyDown={onEnter(() => side && !trial.running && trial.start())}>
          {!side ? (
            <Guess question="现在两边都先到 0。深夜用电只剩四成，哪边先降不到 0？" options={SIDES} onPick={(id) => pick(SIDES.findIndex((o) => o.id === id))} />
          ) : (
            <>
              <p className="ps-fact">
                {step ? '串联线圈小了一半，最少用电七成。' : '深夜用电四成，芯片会自己稳住输出。'}
                左边到 0 以后，前后各留 {SPARE} ns（本例）。
              </p>
              <Gap value={nanos} onChange={setNanos} disabled={trial.running} />
              {step === 0 ? (
                <Verdicts items={[{ no: 1, right: side === 'left', what: '左边', why: '左边断开时，只剩串联线圈在拉。用电少，电流小，就拉不动。' }]} />
              ) : null}
              <button type="button" className="g-btn" disabled={trial.running} onClick={trial.start}>就用它</button>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

/* —— Round 3: the chip sets shift and dead time, the player picks the coil —— */

const troubles: Record<Trouble, (o: Outcome) => Failure> = {
  low: ({ outage }) => ({
    title: '停电时输出撑不住',
    hint: `右边已经晚到 ${MOST}°，到头了，输出还是只有 ${outage.volts.toFixed(1)} V，基站断电。线圈太大，电流掉头太慢，推的时间不够。换小一点。真机停下以后，母线上往往还有两三百伏，不能碰。`,
  }),
  tight: ({ degrees }) => ({
    title: '移相角快到头了',
    hint: `停电时要用到 ${degrees.toFixed(0)}°，本例最多 ${LIMIT}°。用电突然变多，就没有余地了，输出会掉下来。换小一点的线圈。`,
  }),
  weak: ({ night }) => ({
    title: '深夜左边降不到 0',
    hint: `用电最少时，左边还有 ${night.leftOver.toFixed(0)} V 就接通，每次都白白发热，剩得越多越热。换大一点的线圈。`,
  }),
  near: ({ plenty }) => ({
    title: '刚刚够，没留余量',
    hint: `深夜的电流${extra(plenty) < 1 ? '只是刚好够' : `只多出 ${extra(plenty)}%`}，本例要多出 ${EXTRA}%。真机的线圈有误差，管子也有差别，差一点就降不到 0。换大一点的线圈。`,
  }),
}
type Size = 'small' | 'same' | 'large'
const SIZES: { id: Size; text: string }[] = [{ id: 'small', text: '换小' }, { id: 'same', text: '都一样' }, { id: 'large', text: '换大' }]
const START = 6e-6
type Moment = 'night' | 'outage'

export const Choose = (p: RoundProps) => <ChooseStep key={p.step} {...p} />

function ChooseStep({ step, nextStep, win, fail, live, misses: tries, kept }: RoundProps) {
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [set] = useState(tries % 2)
  const hinted = step === 0
  const jobs: Job[][] = [[FIRST_JOB, FIRST_JOB], ...NEW_JOBS]
  const job = jobs[step][set]
  /** What the player solved last, which is also where the slider still stands. */
  const oldJob = hinted ? undefined : jobs[step - 1][kept.get('set') ?? 0]
  const oldCoil = kept.get(`coil${step - 1}`) ?? START
  const old = useMemo(() => oldJob && outcomeOf(oldCoil, oldJob), [oldCoil, oldJob])
  const [coil, setCoil] = useKept(kept, `coil${step}`, oldCoil)
  const [picked, pick] = useKept(kept, 'size', -1)
  const size = SIZES[picked]?.id
  const [seen, see] = useState<Moment>('night')
  const outcome = useMemo(() => outcomeOf(coil, job), [coil, job])
  const { trouble } = outcome
  const judge = () => {
    if (trouble) return fail(troubles[trouble](outcome))
    if (step < NEW_JOBS.length) {
      kept.set(`coil${step}`, coil)
      kept.set('set', set)
      return nextStep()
    }
    win(`你选了 ${micro(coil)} µH：深夜的电流多出 ${extra(outcome.plenty)}%，停电时移相角 ${outcome.degrees.toFixed(0)}°。`)
  }
  const later = useTrial(live, 3, judge)
  const first = useTrial(live, 2.4, () => {
    if (trouble === 'low' || trouble === 'tight') return judge()
    see('night')
    later.start()
  })
  const start = () => {
    see('outage')
    first.start()
  }
  const dock = useHandOn(size ? 1 : 0)
  const going = first.running || later.running
  // Under a card the drawing stays with what the player tried.
  const running = going || hinted || !live
  const asked = hinted && !size
  const shown = running ? outcome : (old ?? outcome)
  const percent = (load: number) => `${(load * 100).toFixed(0)}%`
  const moment = running ? seen : 'night'
  const cycle = shown[moment]
  return (
    <>
      <Scene
        key={`${step} ${moment} ${going}`}
        cycle={cycle}
        view={moment === 'night' ? 'swing' : 'push'}
        live={live}
        load="mast"
        happy={moment === 'night' ? shown.night.leftOver < SOFT_VOLTS : shown.outage.volts >= LOW}
        trial={moment === 'night'}
        idle={running ? undefined : { name: '上次', bus: 400 }}
        panel={<Needs plenty={shown.plenty} degrees={shown.degrees} short={shown.outage.volts < LOW} name={running ? undefined : '上次'} />}
      />
      <Dock>
        <div ref={dock} className="ps-dock" onKeyDown={onEnter(() => !asked && !going && start())}>
          {asked ? (
            <Guess question="深夜用电四成，左边降不到 0。串联线圈该换大还是换小？" options={SIZES} onPick={(id) => pick(SIZES.findIndex((o) => o.id === id))} />
          ) : (
            <>
              {hinted ? (
                <div className="ps-switch" role="group" aria-label="看哪个时候">
                  {([['night', `深夜，用电 ${percent(job.night)}`], ['outage', `停电，母线 ${job.outage} V`]] as const).map(([id, text]) => (
                    <button key={id} type="button" aria-pressed={seen === id} disabled={going} onClick={() => see(id)}>{text}</button>
                  ))}
                </div>
              ) : (
                <Brief
                  changes={[
                    { what: '深夜用电', from: percent(oldJob!.night), to: percent(job.night) },
                    { what: '停电时母线', from: String(oldJob!.outage), to: `${job.outage} V` },
                  ]}
                />
              )}
              <Coil value={coil} onChange={setCoil} disabled={going} />
              {hinted && coil !== START ? (
                <Verdicts items={[{ no: 1, right: size === 'large', what: '换大', why: '线圈大，存的能量多，拉得动。可电流掉头也更慢，停电时就要错开更多。' }]} />
              ) : null}
              <button type="button" className="g-btn" disabled={going} onClick={start}>{hinted ? '就用它' : '启动'}</button>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}
