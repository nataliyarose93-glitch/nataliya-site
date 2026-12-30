import { useEffect, useRef, useState } from 'react'
import { Brief } from '../kit/Brief'
import { Commit } from '../kit/Commit'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import { micro } from './Circuit'
import { BUSY, FARADS, FIRST, KNOWN, NEW_SITES, REBOOT, ROOM, settled, START, troubleOf, type Site, type Trouble } from './physics'
import { millis, Scene, showVolts } from './Scene'

type SizeProps = { value: number; onChange: (v: number) => void; disabled?: boolean; label?: string }
const Size = ({ value, onChange, disabled, label = '电容量' }: SizeProps) => (
  <Slider compact label={label} hint="能存多少电" unit="µF" value={value} onChange={onChange} min={FARADS[0]} max={FARADS[1]} log format={micro} disabled={disabled} />
)

/* —— Round 1: guess, then watch —— */

type TimeGuess = 'half' | 'same' | 'double'
type AmpsGuess = 'more' | 'same' | 'less'
const TIMES: { id: TimeGuess; text: string }[] = [{ id: 'half', text: '一半' }, { id: 'same', text: '一样' }, { id: 'double', text: '两倍' }]
const AMPS: { id: AmpsGuess; text: string }[] = [{ id: 'more', text: '变大' }, { id: 'same', text: '不变' }, { id: 'less', text: '变小' }]
const OLD = { farads: START, site: FIRST, name: `原来的 ${micro(START)} µF` }

export function Watch({ win, live }: RoundProps) {
  const [farads, setFarads] = useState(START)
  const [time, setTime] = useState<TimeGuess>()
  const [amps, setAmps] = useState<AmpsGuess>()
  const [seen, setSeen] = useState(false)
  const dock = useRef<HTMLDivElement>(null)
  // The button just pressed is gone, so hand the keyboard on to what replaced it.
  const stage = amps ? 2 : time ? 1 : 0
  useEffect(() => {
    if (stage > 0) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [stage])
  const change = (v: number) => {
    setFarads(v)
    if (v >= START * 1.95) setSeen(true)
  }
  return (
    <>
      <Scene farads={farads} site={FIRST} live={live} ghost={OLD} />
      <Dock>
        <div ref={dock} className="d-dock">
          {!time ? (
            <Guess key="time" no={3} question={`电容换大一倍，断电后掉到 ${REBOOT} V，要花多久？`} options={TIMES} onPick={setTime} />
          ) : !amps ? (
            <Guess key="amps" no={2} question="那断电时，电容送出的电流会？" options={AMPS} onPick={setAmps} />
          ) : (
            <>
              <Size label={seen ? '电容量' : `拖到 ${micro(2 * START)} 以上，看波形`} value={farads} onChange={change} />
              {seen ? (
                <div className="g-dock-row">
                  <Verdicts
                    items={[
                      { no: 3, right: time === 'double', what: '两倍', why: '存的电多一倍，掉得就慢一倍。' },
                      { no: 2, right: amps === 'same', what: '不变', why: '小电脑用多少，它就送多少。' },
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

/* —— Rounds 2 and 3: choose a capacitor and commit —— */

const why = (trouble: Trouble, farads: number, site: Site): Failure => {
  const { low } = settled(farads, site)
  if (trouble === 'reboot')
    return { title: '小电脑重启了', hint: `断电 ${millis(site.off)} ms，电压掉到 ${showVolts(low)}，低于 ${REBOOT} V。换大一点的电容。真机上，服务器这样断一下就关机，没存的数据全丢。` }
  if (trouble === 'tight')
    return { title: '差一点就重启', hint: `最低 ${showVolts(low)}，没留到 ${ROOM} V。再大一点。电容用久了会变小，真机上今天刚好够，过几年就撑不住了。` }
  return { title: '盒子装不下', hint: `本例的盒子最多装 ${micro(site.box)} µF，换小一点的。真机上，电容太大还有一个麻烦：刚通电那一下电流很猛，可能烧断保险丝。` }
}

const LIGHT = { farads: 0, site: FIRST, name: '用电没翻倍时' }

/** Round 2: with the limits on the waveforms, first for the load of round 1 and then for twice as much. */
export function Choose({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [farads, setFarads] = useKept(kept, 'farads', START)
  const site = step === 0 ? FIRST : BUSY
  const trial = useTrial(live, 1, () => {
    const trouble = troubleOf(farads, site)
    if (trouble) return fail(why(trouble, farads, site))
    if (step === 0) return nextStep()
    win(`你选了 ${micro(farads)} µF：断电 ${millis(site.off)} ms，还剩 ${showVolts(settled(farads, site).low)}。`)
  })
  return (
    <>
      <Scene farads={farads} site={site} live={live} limits ghost={step === 0 ? undefined : { ...LIGHT, farads }} />
      <Dock>
        <Commit button="就用它" disabled={trial.running} onStart={trial.start}>
          <Size value={farads} onChange={setFarads} disabled={trial.running} />
        </Commit>
      </Dock>
    </>
  )
}

const RUN = 3
const LAST = { farads: KNOWN.farads, site: FIRST, name: `上次 ${micro(KNOWN.farads)} µF ` }

/** Round 3: other outages, and nothing moves before the player commits. */
export function Decide({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  const [farads, setFarads] = useKept(kept, `farads${step}`, KNOWN.farads)
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const site = NEW_SITES[step][first % 2]
  const longer = site.off > KNOWN.off
  const trial = useTrial(live, RUN, () => {
    const trouble = troubleOf(farads, site)
    if (trouble) {
      const base = why(trouble, farads, site)
      const times = `从 ${millis(KNOWN.off)} 变成 ${millis(site.off)} ms`
      return fail(
        longer && trouble === 'reboot'
          ? { title: base.title, hint: `断电${times}，电压掉得更久，只剩 ${showVolts(settled(farads, site).low)}。断电长了几倍，电容差不多也要大几倍。真机上，服务器这样断一下就关机，没存的数据全丢。` }
          : !longer && trouble === 'big'
            ? { title: base.title, hint: `断电${times}，用不着这么大。本例的盒子最多装 ${micro(site.box)} µF。真机上，电容太大，刚通电那一下电流很猛，可能烧断保险丝。` }
            : base,
      )
    }
    if (step === NEW_SITES.length - 1) return win(`断电短了，电容从 ${micro(KNOWN.farads)} 换到 ${micro(farads)} µF 就够。`)
    nextStep()
  })
  return (
    <>
      <Scene key={step} farads={farads} site={site} live={live} limits ghost={LAST} powered={trial.running || !live} />
      <Dock>
        <Commit
          button="通电" disabled={trial.running} onStart={trial.start}
          above={
            <Brief
              changes={[
                { what: '断电', from: millis(KNOWN.off), to: `${millis(site.off)} ms` },
                { what: '盒子', from: micro(KNOWN.box), to: `${micro(site.box)} µF` },
              ]}
            />
          }
        >
          <Size value={farads} onChange={setFarads} disabled={trial.running} />
        </Commit>
      </Dock>
    </>
  )
}
