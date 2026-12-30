import { useMemo, useState } from 'react'
import type { GameProps } from '../../levels/types'
import { Dock, Game, type Failure, type Round, type RoundProps } from '../kit/Game'
import { useKept, useReducedMotion, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Plot } from '../kit/Plot'
import { Slider } from '../kit/Slider'
import { Winch, type Cargo } from './art'
import { pull, type Pull } from './physics'
import './winch.css'

type Job = { cargo: Cargo; amps: number }
type Setup = {
  jobs: Job[]
  /** Current with an empty hook, A. */
  idle: number
  /** What the switch survives, A. */
  limit: number
}
const BY_TURNS: Setup = {
  jobs: [
    { cargo: 'apple', amps: 0.2 },
    { cargo: 'melon', amps: 0.3 },
  ],
  idle: 0.05,
  limit: 0.6,
}
const BY_GAP: Setup = {
  jobs: [
    { cargo: 'piano', amps: 4 },
    { cargo: 'car', amps: 5 },
  ],
  idle: 1,
  limit: 6,
}
/** While the player learns the gap, the turns stay at this. */
const FIXED_TURNS = 12
const FEWEST = 5
/** Fullest core that still counts. The rest is margin for a heavier load or a hotter core. */
const SAFE_FILL = 0.85

/** Seconds: the rope tightens, then the load rises. */
const TIGHTEN = 1.5
const RISE = 1.6
const PERIODS = 3

/** Saturation is to blame only if the same coil without it would have stayed below the limit. */
const blame = (p: Pull, limit: number) => (p.straight > limit ? 'ripple' : 'full')

const WHY: Record<'turns' | 'gap' | 'both', Record<'ripple' | 'full', Failure>> = {
  turns: {
    ripple: { title: '电流起伏太大，管子烧了', hint: '匝数太少，电感量太小，电流一下就冲过上限。多绕几匝。' },
    full: { title: '磁芯满了，电流猛冲', hint: '东西一重，电流变大，磁芯装满了，电感量突然变小。少绕几匝。' },
  },
  gap: {
    ripple: { title: '电流起伏太大，管子烧了', hint: '缝太宽，电感量太小，电流一下就冲过上限。缝开窄一点。' },
    full: { title: '磁芯满了，电流猛冲', hint: '缝太窄，磁芯装满了，电感量突然变小。缝再开宽一点。' },
  },
  both: {
    ripple: { title: '电流起伏太大，管子烧了', hint: '电感量太小。多绕几匝，把缝吃掉的电感量补回来。' },
    full: { title: '磁芯满了，电流猛冲', hint: '缝再开宽一点。匝数越多，磁芯也越容易满，所以两个要一起加。' },
  },
}

const MAKE_ROOM = { turns: '少绕几匝', gap: '缝再开宽一点', both: '缝再开宽一点，或者少绕几匝' }

function Lift({ step, nextStep, win, fail, live, kept, setup, withGap }: RoundProps & { setup: Setup; withGap: boolean }) {
  const [wound, setTurns] = useKept(kept, 'turns', withGap ? FIXED_TURNS : FEWEST)
  const [gap, setGap] = useKept(kept, 'gap', 0)
  const [going, setGoing] = useState(false)
  const still = useReducedMotion()
  const both = withGap && step === 1
  const turns = withGap && !both ? FIXED_TURNS : wound
  const { cargo, amps } = setup.jobs[step]
  const coil = useMemo(() => ({ turns, gap: gap / 1e3 }), [turns, gap])

  const s = useSim(live, () => ({ time: 0, t: 0, load: setup.idle, over: 0, burnt: false, drop: 0, party: 0 }), (s, dt) => {
    if (!still) s.time += dt
    if (!going) return
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      if (step === setup.jobs.length - 1) {
        const p = pull(coil, amps)
        const how = withGap ? `${turns} 匝，缝 ${gap.toFixed(2)} mm` : `${turns} 匝`
        return win(`你的线圈：${how}。磁芯装到 ${Math.round(p.fill * 100)}%，还留着余量。`)
      }
      Object.assign(s, { t: 0, load: setup.idle })
      setGoing(false)
      return nextStep()
    }
    if (s.burnt) {
      s.over += dt
      s.drop += dt * 210
      if (s.over > 1.5) fail(WHY[!withGap ? 'turns' : both ? 'both' : 'gap'][blame(pull(coil, amps), setup.limit)])
      return
    }
    s.t += dt
    s.load = setup.idle + (amps - setup.idle) * Math.min(1, s.t / TIGHTEN)
    if (pull(coil, s.load).peak > setup.limit) s.over += dt
    // Long enough to see the current turn into a spike.
    if (s.over > 0.55) Object.assign(s, { burnt: true, over: 0 })
    else if (s.over === 0 && s.t > TIGHTEN + RISE) {
      const { fill } = pull(coil, amps)
      if (fill > SAFE_FILL) {
        return fail({
          title: '吊起来了，可磁芯没留余量',
          hint: `磁芯装到 ${Math.round(fill * 100)}%。东西再重一点，磁芯再热一点，电流就会猛冲。${MAKE_ROOM[!withGap ? 'turns' : both ? 'both' : 'gap']}。`,
        })
      }
      s.party = 0.7
    }
  })

  const p = pull(coil, s.load)
  const lift = s.over > 0 && !s.burnt ? 0 : Math.max(0, Math.min(1, (s.t - TIGHTEN) / RISE))
  const wave = Array.from({ length: PERIODS }, (_, k) => p.wave.map(([x, a]): [number, number] => [x + k, a])).flat()
  const risky = p.peak > setup.limit
  const start = () => setGoing(true)
  const show = (a: number) => `${a.toFixed(a < 1 ? 2 : 1)} A`
  return (
    <>
      <div className={`g-stage winch-stage${both ? ' is-tight' : ''}`}>
        <div className="g-panel g-scene winch-scene">
          <Winch
            turns={turns}
            gap={gap}
            fill={s.burnt ? 0 : p.fill}
            lift={lift}
            drop={Math.min(76 * lift, s.drop)}
            cargo={cargo}
            mood={s.burnt ? 'dead' : risky || p.fill > SAFE_FILL ? 'worried' : 'happy'}
            burnt={s.burnt}
          />
        </div>
        <div className="winch-side">
          <Plot
            title={going ? '电流' : '电流（空钩）'}
            summary={`最高电流 ${show(p.peak)}，上限 ${show(setup.limit)}`}
            x={[0, PERIODS]}
            y={[-setup.limit * 0.4, setup.limit * 1.7]}
            bands={[{ from: setup.limit, to: setup.limit * 1.7, tone: 'warn' }]}
            traces={[{ points: [[0, 0], [PERIODS, 0]], tone: 'guide', dashed: true }, { points: wave, tone: risky ? 'second' : 'main' }]}
            marks={[{ at: setup.limit, text: `管子的上限 ${setup.limit} A`, tone: 'second' }]}
          />
          <div className="g-panel winch-meters">
            <Meter label="磁芯多满" value={p.fill} max={1.4} text={`${Math.round(p.fill * 100)}%`} goal={[0, SAFE_FILL]} goalText="别超过 85%，留余量" />
            <Meter label="最高电流" value={p.peak} max={setup.limit * 1.5} text={p.peak > 99 ? '>99 A' : show(p.peak)} goal={[0, setup.limit]} goalText={`不超过 ${setup.limit} A`} />
          </div>
        </div>
      </div>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && start()}>
          <div className="g-sliders">
            {withGap ? (
              <Slider
                compact={both}
                disabled={going}
                label="磁芯的缝"
                hint="画得比实际宽"
                unit="mm"
                value={gap}
                onChange={setGap}
                min={0}
                max={1}
                step={0.05}
                format={(v) => v.toFixed(2)}
              />
            ) : null}
            {!withGap || both ? (
              <Slider compact={both} disabled={going} label="匝数" hint="线在磁芯上绕几圈" unit="匝" value={turns} onChange={setTurns} min={FEWEST} max={40} />
            ) : null}
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going}>
            起吊
          </button>
        </div>
      </Dock>
    </>
  )
}

const ByTurns = (p: RoundProps) => <Lift {...p} setup={BY_TURNS} withGap={false} />
const ByGap = (p: RoundProps) => <Lift {...p} setup={BY_GAP} withGap />

const ROUNDS: Round[] = [
  {
    id: 'turns',
    name: '绕线',
    goals: ['给吊机的线圈绕几匝，把苹果吊上去', '西瓜更重，电流也更大，再吊一次'],
    View: ByTurns,
    won: {
      title: '西瓜上去了',
      text: '匝数越多，电感量越大，电流越平。可是电流一样时，匝数越多，磁芯也越满。满了，电感量骤降，电流猛冲。',
      terms: '磁芯装满，叫“磁饱和”。',
    },
  },
  {
    id: 'gap',
    name: '开缝',
    goals: ['钢琴重得多，给磁芯开一条缝', '小汽车更重，匝数和缝一起调'],
    View: ByGap,
    won: {
      title: '同一颗磁芯，吊起了小汽车',
      text: '开了缝，磁芯没那么容易满，电感量也小了，再多绕几匝补回来。代价是线更长、更热，下一关再算。真的吊机还要有断电就自动抱紧的刹车，吊着东西时，下面绝不能站人。',
      terms: '这条缝叫“气隙”。线圈存的能量，大部分就在缝里。',
    },
  },
]

export default function WinchGame({ onComplete }: GameProps) {
  return <Game title="磁性元件基础" rounds={ROUNDS} onComplete={onComplete} />
}
