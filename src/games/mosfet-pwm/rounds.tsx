import { useRef, useState } from 'react'
import { Commit } from '../kit/Commit'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useHandOn, useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import { SolveClimb, SolveDesign, SolveHeat } from './calculate'
import { WhyClimb, WhyHot } from './explain'
import { celsius, FASTEST, FIRST, onTime, ripple, SLOWEST, troubleOf, type Trouble } from './physics'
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

function Watch({ nextStep, live }: RoundProps) {
  const [f, setF] = useState(SLOWEST)
  const [wave, setWave] = useState<RippleGuess>()
  const [heat, setHeat] = useState<HeatGuess>()
  const [seen, setSeen] = useState(false)
  const dock = useRef<HTMLDivElement>(null)
  const change = (v: number) => {
    setF(v)
    if (v > FASTEST * 0.85) setSeen(true)
  }

  useHandOn(dock, heat ? 2 : wave ? 1 : 0)

  return (
    <>
      <Scene f={f} site={FIRST} live={live} ghost={{ f: SLOWEST, henries: FIRST.henries, name: '原来' }} />
      <Dock>
        <div ref={dock} className="s-dock">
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
                  <button type="button" className="g-btn" onClick={nextStep}>
                    为什么？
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

/** First the change with the slider, then why, then a sum about another coil. */
export function Climb(p: RoundProps) {
  if (p.step === 0) return <Watch {...p} />
  if (p.step === 1) return <WhyClimb live={p.live} onDone={p.nextStep} />
  return <SolveClimb live={p.live} onMiss={p.miss} onDone={() => p.win()} />
}

/* —— Round 2: choose a speed and commit —— */

const swaps = (f: number) => `一秒切换 ${((2 * f) / 1e4).toFixed(0)} 万次`
const LOSS: Record<Trouble, (f: number) => Failure> = {
  ripple: (f) => ({
    title: '电流起伏太大',
    hint: `每次接通 ${(onTime(f) * 1e6).toFixed(1)} µs，太久了，电流爬高了 ${showAmps(ripple(f, FIRST.henries))}。最高点太高，真的线圈可能饱和，电流猛冲，把管子烧坏。开关再快一点。`,
  }),
  hot: (f) => ({
    title: '管子太热',
    hint: `${swaps(f)}，每次都热一下，积到了 ${celsius(f, FIRST).toFixed(0)} °C。真的管子一直过热会烧坏，还可能变成短路。开关慢一点。`,
  }),
}

function Choose({ nextStep, fail, live, f, setF }: RoundProps & { f: number; setF: (f: number) => void }) {
  const trial = useTrial(live, 1, () => {
    const trouble = troubleOf(f, FIRST)
    if (trouble) fail(LOSS[trouble](f))
    else nextStep()
  })
  return (
    <>
      <Scene f={f} site={FIRST} live={live} limits />
      <Dock>
        <Commit button="就用它" disabled={trial.running} onGo={trial.start}>
          <Speed f={f} onChange={setF} disabled={trial.running} />
        </Commit>
      </Dock>
    </>
  )
}

/** The speed the player chose is the one the explanation talks about. */
export function Hot(p: RoundProps) {
  const [f, setF] = useKept(p.kept, 'f', SLOWEST * 1.6)
  if (p.step === 0) return <Choose {...p} f={f} setF={setF} />
  if (p.step === 1) return <WhyHot f={f} live={p.live} onDone={p.nextStep} />
  return <SolveHeat f={f} live={p.live} onMiss={p.miss} onDone={() => p.win()} />
}

/* —— Round 3: a whole design, worked out before anything moves —— */

export const Decide = (p: RoundProps) => <SolveDesign live={p.live} onMiss={p.miss} onDone={p.win} />
