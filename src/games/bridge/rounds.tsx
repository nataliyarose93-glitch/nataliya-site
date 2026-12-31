import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Brief } from '../kit/Brief'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts, type Verdict } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import {
  FEWEST, gap, HIGH, KNOWN, LONGEST, LONGEST_PLAIN, LOW, MOST, NEW_JOBS, outputVolts, PLAIN, RIGHT_TURNS, SHORTEST, shorts,
  troubleOf, type Setting, type Trouble,
} from './physics'
import { margin, nano, Scene, type Ghost } from './Scene'

const kilo = (f: number) => (f / 1e3).toFixed(0)

type ControlProps = { value: number; onChange: (v: number) => void; disabled?: boolean; label?: string }
const DeadTime = ({ min = SHORTEST, max = LONGEST, label = '空档', ...rest }: ControlProps & { min?: number; max?: number }) => (
  <Slider label={label} hint="关掉这对，到打开那对" unit="ns" min={min} max={max} step={10e-9} format={nano} compact {...rest} />
)
const Turns = (p: ControlProps) => (
  <Slider label="左边线圈" hint={`右边每半边 ${RIGHT_TURNS} 圈`} unit="圈" min={FEWEST} max={MOST} step={1} format={(v) => v.toFixed(0)} compact {...p} />
)

/** The button just pressed is gone, so hand the keyboard on to what replaced it. */
function useHandOn(stage: number) {
  const dock = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (stage > 0) dock.current?.querySelector<HTMLElement>('[data-main-control]')?.focus({ preventScroll: true })
  }, [stage])
  return dock
}

/* —— Round 1: guess, then watch —— */

type Flip = 'same' | 'zero' | 'flips'
type Level = 'up' | 'same' | 'down'
const FLIPS: { id: Flip; text: string }[] = [
  { id: 'same', text: '还是 +400 V' }, { id: 'zero', text: '变成 0' }, { id: 'flips', text: '翻成 −400 V' },
]
const LEVELS: { id: Level; text: string }[] = [{ id: 'up', text: '变高' }, { id: 'same', text: '不变' }, { id: 'down', text: '变低' }]
const FIRST_LOOK: Ghost = { ...PLAIN, name: '原来' }

export function Watch({ win, live }: RoundProps) {
  const [dead, setDead] = useState(PLAIN.dead)
  const [flip, setFlip] = useState<Flip>()
  const [level, setLevel] = useState<Level>()
  const [seen, setSeen] = useState(false)
  const dock = useHandOn(level ? 2 : flip ? 1 : 0)
  const change = (v: number) => {
    setDead(v)
    if (v > LONGEST_PLAIN * 0.8) setSeen(true)
  }
  return (
    <>
      <Scene setting={{ ...PLAIN, dead }} live={live} load="lamp" ghost={FIRST_LOOK} half={!flip} />
      <Dock>
        <div ref={dock} className="br-dock">
          {!flip ? (
            <Guess key="flip" no={2} question="换另一对管子通，变压器两端的电压会？" options={FLIPS} onPick={setFlip} />
          ) : !level ? (
            <Guess key="level" no={3} question="中间的空档加长，灯上的电压会？" options={LEVELS} onPick={setLevel} />
          ) : (
            <>
              <DeadTime label={seen ? '空档' : '拖到最右边，看波形'} value={dead} onChange={change} min={PLAIN.dead} max={LONGEST_PLAIN} />
              {seen ? (
                <div className="g-dock-row">
                  <Verdicts
                    items={[
                      { no: 2, right: flip === 'flips', what: '翻成 −400 V', why: '另一对从反方向推。' },
                      { no: 3, right: level === 'down', what: '变低', why: '空档里没人推，平均就低了。' },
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

/** `free` when the turns can be changed as well. */
const reasons: Record<Trouble, (s: Setting, free?: boolean) => Failure> = {
  short: (s) => ({
    title: '上下同时通，短路了',
    hint: `最慢的管子要 ${nano(s.slow)} ns 才关断，空档只有 ${nano(s.dead)} ns。真的 ${s.bus} V 母线上，每次换手都这样短路一下，管子很快就会炸裂，碎片和电弧会伤人。空档要更长。`,
  }),
  thin: (s) => ({
    title: '余量太薄',
    hint: `空档只比最慢的管子多 ${nano(gap(s))} ns，本例至少要多 ${margin} ns。真的管子热了会更慢，一慢就短路、炸裂。空档再长一点。`,
  }),
  gap: (s, free) => ({
    title: '电压太低',
    hint: `每个周期有两次 ${nano(gap(s))} ns 没人推，只剩 ${outputVolts(s).toFixed(1)} V。真的设备电压不够，会重启或停机。可以缩短空档，但余量要留够。${free ? '左边少绕几圈也行。' : ''}`,
  }),
  turns: (s) => ({
    title: '电压太低',
    hint: `母线 ${s.bus} V，左边 ${s.turns} 圈太多，右边分到的电压就低，只有 ${outputVolts(s).toFixed(1)} V。真的设备电压不够，会重启或停机。`,
  }),
  high: (s) => ({
    title: '电压太高',
    hint: `左边只有 ${s.turns} 圈，右边到了 ${outputVolts(s).toFixed(1)} V，超过本例的 ${HIGH} V。真的电压过高，会烧坏后面的设备，甚至起火。`,
  }),
}

type CommitProps = {
  round: RoundProps
  setting: Setting
  button: string
  /** Seconds the result is shown before it is judged. A short always gets time to be seen. */
  seconds: number
  last: boolean
  /** Both dead time and turns are the player's. */
  free?: boolean
  note?: string
  scene: (running: boolean) => ReactNode
  /** Something to answer before the controls appear. */
  guess?: ReactNode
  children: (locked: boolean) => ReactNode
}

function Commit({ round: { win, fail, nextStep, live }, setting, button, seconds, last, free, note, scene, guess, children }: CommitProps) {
  const trial = useTrial(live, shorts(setting) ? 2.3 : seconds, () => {
    const trouble = troubleOf(setting)
    if (trouble) return fail(reasons[trouble](setting, free))
    if (last) return win(note)
    nextStep()
  })
  const locked = trial.running
  const dock = useHandOn(guess === undefined ? 0 : guess ? -1 : 1)
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !locked) trial.start()
  }
  return (
    <>
      {scene(locked || !live)}
      <Dock>
        <div ref={dock} className="br-dock" onKeyDown={onKeyDown}>
          {guess || (
            <>
              {children(locked)}
              <button type="button" className="g-btn" disabled={locked} onClick={trial.start}>{button}</button>
            </>
          )}
        </div>
      </Dock>
    </>
  )
}

type Lower = 'primary' | 'output' | 'both'
const LOWERS: { id: Lower; text: string }[] = [
  { id: 'primary', text: '波形 2' }, { id: 'output', text: '波形 3' }, { id: 'both', text: '两条都矮' },
]
const verdictOf = (guess: Lower): Verdict => ({
  no: 3, right: guess === 'output', what: '只有波形 3 变矮', why: '左边一直是 400 V 在推，圈数只改右边。',
})
const START_TURNS = 40

export function Choose(p: RoundProps) {
  return p.step === 0 ? <ChooseDead {...p} /> : <ChooseTurns {...p} />
}

function ChooseDead(p: RoundProps) {
  const [dead, setDead] = useKept(p.kept, 'dead', LONGEST - 40e-9)
  const setting = { ...KNOWN, dead }
  return (
    <Commit
      round={p}
      setting={setting}
      button="就用它"
      seconds={1}
      last={false}
      scene={(running) => <Scene key={String(running)} setting={setting} live={p.live} load="lamp" limits trial={running} />}
    >
      {(locked) => (
        <>
          <p className="br-fact">最慢的管子，发令后 <b>{nano(KNOWN.slow)} ns</b> 才关断。本例至少再多留 {margin} ns。</p>
          <DeadTime value={dead} onChange={setDead} disabled={locked} />
        </>
      )}
    </Commit>
  )
}

function ChooseTurns(p: RoundProps) {
  const [turns, setTurns] = useKept(p.kept, 'turns', START_TURNS)
  const [picked, pick] = useKept(p.kept, 'guess', -1)
  const guess = LOWERS[picked]?.id
  const setting = { ...KNOWN, turns }
  return (
    <Commit
      round={p}
      setting={setting}
      button="就用它"
      seconds={1}
      last
      note={
        // Below the limit if the whole dead time is lost, which is how the page checks this design.
        outputVolts({ ...setting, slow: 0 }) < LOW
          ? `左边 ${turns} 圈，算出来 ${outputVolts(setting).toFixed(1)} V，只比下限多 1 V。真的管子换手更慢，可能就不够了。真机要再少绕一两圈，留出余量。`
          : `左边 ${turns} 圈，算出来 ${outputVolts(setting).toFixed(1)} V。真的管子换手更慢，会再低一点，这里留了余量。`
      }
      scene={(running) => (
        <Scene key={String(running)} setting={setting} live={p.live} load="mast" limits trial={running} ghost={{ ...KNOWN, turns: START_TURNS, name: '原来' }} />
      )}
      guess={guess ? null : (
        <Guess question="左边多绕几圈，哪条波形会变矮？" options={LOWERS} onPick={(id) => pick(LOWERS.findIndex((o) => o.id === id))} />
      )}
    >
      {(locked) => (
        <>
          <Turns value={turns} onChange={setTurns} disabled={locked} />
          {turns !== START_TURNS && guess ? <Verdicts items={[verdictOf(guess)]} /> : null}
        </>
      )}
    </Commit>
  )
}

export function Decide(p: RoundProps) {
  const { step, misses, kept } = p
  // Another try gets other numbers, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const job = NEW_JOBS[step][first % 2]
  const [dead, setDead] = useKept(kept, `dead${step}`, KNOWN.dead)
  const [turns, setTurns] = useKept(kept, `turns${step}`, KNOWN.turns)
  const setting = { ...job, dead, turns }
  const changes = [
    { what: '频率', from: kilo(KNOWN.f), to: `${kilo(job.f)} kHz` },
    { what: '母线', from: String(KNOWN.bus), to: `${job.bus} V` },
    { what: '关断', from: nano(KNOWN.slow), to: `${nano(job.slow)} ns` },
  ].filter((c) => !c.to.startsWith(`${c.from} `))
  return (
    <Commit
      round={p}
      setting={setting}
      button="启动"
      seconds={2.8}
      free
      last={step === NEW_JOBS.length - 1}
      note={`这次是 ${kilo(job.f)} kHz，空档 ${nano(dead)} ns，匝比 ${turns} : ${RIGHT_TURNS}，算出来 ${outputVolts(setting).toFixed(1)} V，真的会再低一点。`}
      scene={(running) => (
        <Scene
          key={String(running)}
          setting={setting}
          live={p.live}
          load="mast"
          limits
          powered={running}
          trial={running}
          ghost={{ ...KNOWN, name: '上次' }}
        />
      )}
    >
      {(locked) => (
        <>
          <Brief changes={changes} />
          <div className="br-pair">
            <DeadTime value={dead} onChange={setDead} disabled={locked} />
            <Turns value={turns} onChange={setTurns} disabled={locked} />
          </div>
        </>
      )}
    </Commit>
  )
}
