import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import {
  celsius, FASTEST, FIRST, KNOWN, NEW_SITES, onTime, ripple, SLOWEST, SMALLER, troubleOf, type Site,
} from './physics'
import { Scene, showAmps } from './Scene'

const kilo = (f: number) => (f / 1e3).toFixed(0)

type SpeedProps = { f: number; onChange: (f: number) => void; label?: string; disabled?: boolean }
const Speed = ({ f, onChange, label = '开关频率', disabled }: SpeedProps) => (
  <Slider
    label={label}
    hint="每秒通断多少千次"
    unit="kHz"
    value={f}
    onChange={onChange}
    min={SLOWEST}
    max={FASTEST}
    log
    format={kilo}
    disabled={disabled}
    compact
  />
)

/* —— Round 1: guess, then watch —— */

type RippleGuess = 'smaller' | 'same' | 'bigger'
type HeatGuess = 'hotter' | 'same' | 'cooler'
const RIPPLE_WORDS: Record<RippleGuess, string> = { bigger: '变大', same: '不变', smaller: '变小' }
const HEAT_WORDS: Record<HeatGuess, string> = { cooler: '更凉', same: '不变', hotter: '更热' }
const options = <T extends string>(words: Record<T, string>) =>
  (Object.keys(words) as T[]).map((id) => ({ id, text: words[id] }))

export function Watch({ win, live }: RoundProps) {
  const [f, setF] = useState(SLOWEST)
  const [wave, setWave] = useState<RippleGuess>()
  const [heat, setHeat] = useState<HeatGuess>()
  const [seen, setSeen] = useState(false)
  const dock = useRef<HTMLDivElement>(null)
  const change = (v: number) => {
    setF(v)
    if (v > FASTEST * 0.85) setSeen(true)
  }

  // The button just pressed is gone, so hand the keyboard on to what replaced it.
  const stage = heat ? 2 : wave ? 1 : 0
  useEffect(() => {
    if (stage > 0) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [stage])

  return (
    <>
      <Scene f={f} site={FIRST} live={live} ghost={{ f: SLOWEST, henries: FIRST.henries, name: '原来' }} />
      <Dock>
        <div ref={dock} className="pwm-dock">
          {!wave ? (
            <Guess key="wave" no={2} question="开关再快一点，电流的起伏会？" options={options(RIPPLE_WORDS)} onPick={setWave} />
          ) : !heat ? (
            <Guess key="heat" no={3} question="那开关管会？" options={options(HEAT_WORDS)} onPick={setHeat} />
          ) : (
            <>
              <Speed label={seen ? '开关快慢' : '拖到最右边，看波形'} f={f} onChange={change} />
              {seen ? (
                <div className="g-dock-row">
                  <Verdicts
                    items={[
                      { no: 2, right: wave === 'smaller', what: '起伏变小', why: '接通得短，电流爬不高。' },
                      { no: 3, right: heat === 'hotter', what: '更热', why: '切换得多，热就多。' },
                    ]}
                  />
                  <button type="button" className="g-btn" onClick={() => win()}>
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

/* —— Rounds 2 and 3: choose a speed and commit —— */

type Reason = (f: number, site: Site) => Failure
const swaps = (f: number) => `一秒切换 ${((2 * f) / 1e4).toFixed(0)} 万次`

const tooWavy: Reason = (f, site) => ({
  title: '电流起伏太大',
  hint: `每次接通 ${(onTime(f) * 1e6).toFixed(1)} µs，太久了，电流爬高了 ${showAmps(ripple(f, site.henries))}。最高点太高，真的线圈可能饱和，电流猛冲，把管子烧坏。开关再快一点。`,
})
const tooHot: Reason = (f, site) => ({
  title: '管子太热',
  hint: `${swaps(f)}，每次都热一下，积到了 ${celsius(f, site).toFixed(0)} °C。真的管子一直过热会烧坏，还可能变成短路。开关慢一点。`,
})

type CommitProps = RoundProps & {
  site: Site
  last: boolean
  seconds: number
  start: number
  button: string
  scene: (f: number, running: boolean) => ReactNode
  brief?: ReactNode
  why?: Partial<Record<'ripple' | 'hot', Reason>>
  note?: (f: number) => string
}

function Commit({ site, last, seconds, start, button, scene, brief, why, note, nextStep, win, fail, live, kept }: CommitProps) {
  const [f, setF] = useKept(kept, 'f', start)
  const trial = useTrial(live, seconds, () => {
    const trouble = troubleOf(f, site)
    if (trouble) return fail((why?.[trouble] ?? { ripple: tooWavy, hot: tooHot }[trouble])(f, site))
    if (last) return win(note?.(f))
    nextStep()
  })
  const locked = trial.running
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !locked) trial.start()
  }
  return (
    <>
      {scene(f, locked || !live)}
      <Dock>
        <div className="pwm-dock">
          {brief}
          <div className="g-dock-row" onKeyDown={onKeyDown}>
            <Speed f={f} onChange={setF} disabled={locked} />
            <button type="button" className="g-btn" disabled={locked} onClick={trial.start}>
              {button}
            </button>
          </div>
        </div>
      </Dock>
    </>
  )
}

export function Choose(p: RoundProps) {
  const site = p.step === 0 ? FIRST : SMALLER
  return (
    <Commit
      {...p}
      site={site}
      last={p.step === 1}
      seconds={1}
      start={SLOWEST * 1.6}
      button="就用它"
      scene={(f) => (
        <Scene
          f={f}
          site={site}
          live={p.live}
          limits
          ghost={p.step === 1 ? { f, henries: FIRST.henries, name: '原来的线圈' } : undefined}
        />
      )}
    />
  )
}

const RUN = 2.6

export function Decide(p: RoundProps) {
  const { step, misses } = p
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const site = NEW_SITES[step][first % 2]
  const bigger = site.henries > KNOWN.henries
  const micro = (h: number) => (h * 1e6).toFixed(0)
  return (
    <Commit
      {...p}
      site={site}
      last={step === NEW_SITES.length - 1}
      seconds={RUN}
      start={KNOWN.f}
      button="通电"
      scene={(f, running) => (
        <Scene
          f={f}
          site={site}
          live={p.live}
          powered={running}
          limits
          ghost={{ ...KNOWN, name: `上次 ${kilo(KNOWN.f)} kHz ` }}
        />
      )}
      brief={
        <Brief
          changes={[
            { what: '线圈', from: micro(KNOWN.henries), to: `${micro(site.henries)} µH` },
            { what: '机箱里', from: String(KNOWN.room), to: `${site.room} °C` },
          ]}
        />
      }
      why={
        bigger
          ? {
              hot: (f, s) => ({
                title: '管子太热',
                hint: `机箱本来就热，又${swaps(f)}，到了 ${celsius(f, s).toFixed(0)} °C。线圈大，电流爬得慢，不用开关这么快。`,
              }),
              ripple: (f, s) => ({
                title: '慢过头了',
                hint: `线圈大，可以慢一点。可每次接通 ${(onTime(f) * 1e6).toFixed(1)} µs，电流还是爬高了 ${showAmps(ripple(f, s.henries))}。`,
              }),
            }
          : {
              ripple: (f, s) => ({
                title: '电流起伏太大',
                hint: `线圈小，电流爬得急，这次爬高了 ${showAmps(ripple(f, s.henries))}。每次接通要更短，开关就要更快。`,
              }),
            }
      }
      note={(f) => `线圈小了，你把开关从 ${kilo(KNOWN.f)} 调到 ${kilo(f)} kHz，电流照样稳。`}
    />
  )
}
