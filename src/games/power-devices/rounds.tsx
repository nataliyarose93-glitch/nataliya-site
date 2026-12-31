import { useMemo, useState } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Trial } from '../kit/Trial'
import { useHandOn } from '../kit/useHandOn'
import { atRating, HIGHEST_BUS, KINDS, KNOWN, LEAST, MOST, NEW_JOBS, RATINGS, START } from './jobs'
import { DEVICES, MOST_HEAT, periodOf, SHARE, tooHot, troubleOf, type Kind, type Period, type Setting, type Trouble } from './physics'
import { Pick } from './Pick'
import { Scene } from './Scene'
import type { Ghost } from './waves'

const milli = (ohm: number) => (ohm * 1e3).toFixed(0)
const NAMES: Record<Kind, string> = {
  si600: '硅', si650: '硅', si800: '硅', sic650: '碳化硅', gan650: '氮化镓', sic1200: '碳化硅',
}
const nameOf = (kind: Kind) => `${NAMES[kind]} ${DEVICES[kind].rated} V`

const usePeriod = ({ kind, ohm, bus, from, watts, f }: Setting) =>
  useMemo(() => periodOf({ kind, ohm, bus, from, watts, f }), [kind, ohm, bus, from, watts, f])

type ControlProps = { value: number; onChange: (v: number) => void; disabled?: boolean; label?: string }
const Ohm = ({ label = '导通电阻', ...rest }: ControlProps) => (
  <Slider label={label} hint="管子热的时候" unit="mΩ" min={LEAST} max={MOST} log format={milli} compact {...rest} />
)

/* —— Round 1: guess, then watch —— */

type When = 'on' | 'off' | 'change'
type Trend = 'less' | 'turns' | 'more'
const WHENS: { id: When; text: string }[] = [
  { id: 'on', text: '通着的时候' }, { id: 'off', text: '断着的时候' }, { id: 'change', text: '换手那一下' },
]
const TRENDS: { id: Trend; text: string }[] = [{ id: 'less', text: '一直变少' }, { id: 'turns', text: '先少后多' }, { id: 'more', text: '一直变多' }]
const FIRST_LOOK: Ghost = { period: periodOf({ ...KNOWN, ohm: START }), name: '原来' }

export function Watch({ win, live }: RoundProps) {
  const [ohm, setOhm] = useState(START)
  const [when, setWhen] = useState<When>()
  const [trend, setTrend] = useState<Trend>()
  const [seen, setSeen] = useState(false)
  const dock = useHandOn(trend ? 2 : when ? 1 : 0)
  const period = usePeriod({ ...KNOWN, ohm })
  const change = (v: number) => {
    setOhm(v)
    if (v < LEAST * 1.4) setSeen(true)
  }
  return (
    <>
      <Scene period={period} live={live} hidden={!when} ghost={ohm === START ? undefined : FIRST_LOOK} />
      <Dock>
        <div ref={dock} className="br-dock">
          {!when ? (
            <Guess key="when" no={2} question="管子什么时候热得最猛？" options={WHENS} onPick={setWhen} />
          ) : !trend ? (
            <Guess key="trend" no={2} question="电阻一路调小，积下的热会？" options={TRENDS} onPick={setTrend} />
          ) : (
            <>
              <Ohm label={seen ? '导通电阻' : '慢慢拖到最左边，看热'} value={ohm} onChange={change} />
              {seen ? (
                <div className="g-dock-row">
                  <Verdicts
                    items={[
                      { no: 1, right: when === 'change', what: '换手那一下', why: '电压和电流同时在，瞬间有几千瓦。' },
                      { no: 2, right: trend === 'turns', what: '先少后多', why: '电阻小的芯片大，要搬的电荷多，换手就慢。' },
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

/** What the player can change. */
type Free = 'ohm' | 'rating' | 'both'
const watts = (w: number) => `${w.toFixed(1)} W`
const burns = (h: number) => `管子发热 ${watts(h)}，本例的散热器最多带走 ${MOST_HEAT} W。`
const HARM = '真的管子长期超过上限，会提早坏掉；超得多，就会烧坏、炸裂，甚至起火。'

/** No chip size of this kind stays cool enough at this frequency. */
const hopeless = ({ setting }: Period) => {
  for (let ohm = LEAST; ohm <= MOST; ohm *= 1.1) if (!tooHot(periodOf({ ...setting, ohm }).heat.total)) return false
  return true
}

const reasons: Record<Trouble, (p: Period, free: Free) => Failure> = {
  pierced: ({ setting, peak }) => ({
    title: '管子击穿了',
    hint: `断开时要扛 ${peak.toFixed(0)} V：母线 ${setting.bus} V，再加尖峰。这只管子只能扛 ${DEVICES[setting.kind].rated} V。真的母线上，管子会炸裂，碎片和电弧会伤人。换耐压更高的。`,
  }),
  thin: ({ setting, peak }) => ({
    title: '耐压的余量用光了',
    hint: `断开时要扛 ${peak.toFixed(0)} V：母线 ${setting.bus} V，再加尖峰。${DEVICES[setting.kind].rated} V 的管子，本例只用到 ${(SHARE * DEVICES[setting.kind].rated).toFixed(0)} V。再来一个更高的尖峰，就会击穿、炸裂伤人。换耐压更高的。`,
  }),
  conducting: (p, free) => ({
    title: '太热，管子烧坏了',
    hint: `${burns(p.heat.total)}大头是通着的时候，占 ${watts(p.heat.on)}。${HARM}${
      free === 'rating' ? '一样大的芯片，耐压越高，电阻越大。够用就好，换低一档。'
      : free === 'both' && hopeless(p) ? '换手也太频繁，这种材料选多大都太热。换电荷少的材料。' : '选电阻小一点的。'
    }`,
  }),
  switching: (p, free) => ({
    title: '太热，管子烧坏了',
    hint: `${burns(p.heat.total)}大头是换手的两下，占 ${watts(p.heat.closing + p.heat.opening)}。${HARM}${
      free === 'both' && hopeless(p) ? '换手太频繁，这种材料选多大都太热。换电荷少的材料。' : '芯片太大，换手就慢。选电阻大一点的。'
    }`,
  }),
}
const judge = (p: Period, free: Free) => {
  const trouble = troubleOf(p)
  return trouble && reasons[trouble](p, free)
}
/** A switch that breaks always gets time to be seen. */
const secondsFor = (p: Period, seconds: number) => (troubleOf(p) && troubleOf(p) !== 'thin' ? 2.3 : seconds)

export function Choose(p: RoundProps) {
  return p.step === 0 ? <ChooseOhm {...p} /> : <ChooseRating {...p} />
}

function ChooseOhm(p: RoundProps) {
  const [ohm, setOhm] = useKept(p.kept, 'ohm', START)
  const period = usePeriod({ ...KNOWN, ohm })
  return (
    <Trial
      round={p}
      judge={() => judge(period, 'ohm')}
      button="就用它"
      seconds={secondsFor(period, 1)}
      last={false}
      scene={(running) => (
        <Scene key={String(running)} period={period} live={p.live} limits trial={running} ghost={ohm === START ? undefined : FIRST_LOOK} />
      )}
    >
      {(locked) => <Ohm value={ohm} onChange={setOhm} disabled={locked} />}
    </Trial>
  )
}

type Warmth = 'hotter' | 'same' | 'cooler'
const WARMTHS: { id: Warmth; text: string }[] = [{ id: 'hotter', text: '更热' }, { id: 'same', text: '一样热' }, { id: 'cooler', text: '更凉' }]
const RATED_LOW: Ghost = { period: periodOf(atRating('si600')), name: '600 V 的管子' }

function ChooseRating(p: RoundProps) {
  const [index, setIndex] = useKept(p.kept, 'rating', 0)
  const [picked, pick] = useKept(p.kept, 'guess', -1)
  const [seen, see] = useKept(p.kept, 'seen', 0)
  const kind = RATINGS[index]
  const setting = atRating(kind)
  const period = usePeriod(setting)
  const guess = WARMTHS[picked]?.id
  return (
    <Trial
      round={p}
      judge={() => judge(period, 'rating')}
      button="就用它"
      seconds={secondsFor(period, 1)}
      last
      note={`母线最高 ${HIGHEST_BUS} V，加上尖峰是 ${period.peak.toFixed(0)} V。选了 ${DEVICES[kind].rated} V 的，发热 ${watts(period.heat.total)}。`}
      scene={(running) => (
        <Scene key={String(running)} period={period} live={p.live} limits trial={running} ghost={index === 0 ? undefined : RATED_LOW} />
      )}
      guess={guess ? null : (
        <Guess no={2} question="芯片一样大，选耐压更高的，会？" options={WARMTHS} onPick={(id) => pick(WARMTHS.findIndex((o) => o.id === id))} />
      )}
    >
      {(locked) => (
        <>
          <Pick
            label="耐压（芯片一样大）"
            options={RATINGS.map((k) => ({ id: k, name: `${DEVICES[k].rated} V`, note: `${milli(atRating(k).ohm)} mΩ` }))}
            value={kind}
            onChange={(k) => {
              setIndex(RATINGS.indexOf(k))
              see(1)
            }}
            disabled={locked}
          />
          {seen ? (
            <Verdicts items={[{ no: 2, right: guess === 'hotter', what: '更热', why: '耐压高的硅片要做得厚，电阻就大。' }]} />
          ) : null}
        </>
      )}
    </Trial>
  )
}

const LAST_TIME: Ghost = { period: periodOf(KNOWN), name: '上次' }

/** Each step starts from the old switch again. */
export const Decide = (p: RoundProps) => <DecideStep key={p.step} {...p} />

function DecideStep(p: RoundProps) {
  const { step, misses, kept } = p
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const job = NEW_JOBS[step][first % 2]
  const [index, setIndex] = useKept(kept, `kind${step}`, 0)
  const [ohm, setOhm] = useKept(kept, `ohm${step}`, KNOWN.ohm)
  const kind = KINDS[index]
  const period = usePeriod({ ...job, kind, ohm })
  const high = job.bus > 700
  return (
    <Trial
      round={p}
      judge={() => judge(period, 'both')}
      button="启动"
      seconds={secondsFor(period, 3.4)}
      last={step === NEW_JOBS.length - 1}
      note={`${nameOf(kind)}，${milli(ohm)} mΩ：最高扛 ${period.peak.toFixed(0)} V，发热 ${watts(period.heat.total)}。`}
      scene={(running) => (
        <Scene key={String(running)} period={period} live={p.live} limits powered={running} trial={running} ghost={LAST_TIME} high={high} />
      )}
    >
      {(locked) => (
        <>
          <Brief
            changes={[
              { what: '频率', from: String(KNOWN.f / 1e3), to: `${job.f / 1e3} kHz` },
              { what: '母线', from: String(HIGHEST_BUS), to: `最高 ${job.bus} V` },
              { what: '功率', from: String(KNOWN.watts / 1e3), to: `${job.watts / 1e3} kW` },
            ].filter((_, i) => (high ? i > 0 : i === 0))}
          />
          {high ? <p className="pd-danger"><b>更危险</b>三相供电的大设备里常见，碰到会致命。</p> : null}
          <div className="br-pair pd-pair">
            <Pick
              label="管子"
              options={KINDS.map((k) => ({ id: k, name: NAMES[k], note: `${DEVICES[k].rated} V` }))}
              value={kind}
              onChange={(k) => setIndex(KINDS.indexOf(k))}
              disabled={locked}
            />
            <Ohm value={ohm} onChange={setOhm} disabled={locked} />
          </div>
        </>
      )}
    </Trial>
  )
}
