import { useState } from 'react'
import type { GameProps } from '../../levels/types'
import { Dock, Game, type Failure, type Round, type RoundProps } from '../kit/Game'
import { ease, useKept, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Plot } from '../kit/Plot'
import { Slider } from '../kit/Slider'
import { packing, type Core } from '../magnetics/physics'
import { CutOpen } from './art'
import './choke.css'
import { AIR, heading, look, LOW, TALL } from './physics'

/** What the switch survives, A. */
const LIMIT = 20
/** Fullest hot core that still counts. The rest is margin for start-up, overload and a hotter day. */
const SAFE_FILL = 0.85
/** Highest average temperature, °C: the limit for the lowest insulation class, 105. The hottest spot is above it. */
const HOT = 100
const MORNING = 25
/** Mains voltage: normal, and as low as it may get. */
const NORMAL = 220
const SAG = 176

type Trouble = 'ripple' | 'full' | 'warm' | 'hot' | 'edge'
type Task = {
  core: Core
  /** Mains voltage of each step. */
  mains: number[]
  start: { turns: number; gap: number; wire: number }
  /** How many of wire, turns and air gap the player may change. */
  free: 1 | 2 | 3
  why: Record<Trouble, Failure>
}

const BLAST = '真机上，管子可能当场炸裂。'
/** The hints name only what the round lets the player change. */
const why = (free: 1 | 2 | 3): Task['why'] => ({
  edge: {
    title: '撑住了，可磁芯没留余量',
    hint: `热的时候，磁芯超过了 85%。启动、过载，或者再热一点，它就会饱和。${free > 2 ? '气隙开宽一点，或者少绕几匝' : '少绕几匝'}。${BLAST}`,
  },
  ripple: { title: '电流起伏太大，管子烧了', hint: `电感量太小。多绕几匝${free > 2 ? '，或者把气隙开窄一点' : ''}。${BLAST}` },
  full: { title: '磁芯饱和，电流猛冲', hint: `磁芯满了。${free > 2 ? '气隙开宽一点，或者少绕几匝' : '少绕几匝'}。${BLAST}` },
  warm: { title: '越来越热，磁芯饱和了', hint: `刚开机没事，热了才饱和：铁氧体越热越容易满。${free > 2 ? '气隙开宽一点，或者少绕几匝' : '少绕几匝'}。${BLAST}` },
  hot: {
    title: '线圈过热，绝缘撑不久',
    hint: free > 1 ? '铜损太高。线粗一点；绕不下，就少绕几匝。绝缘长期过热会变脆，一旦短路，真机可能起火。' : '线太细，电阻大，铜损高。换粗一点的线。绝缘长期过热会变脆，一旦短路，真机可能起火。',
  },
})
const WIRE: Task = { core: TALL, mains: [NORMAL, SAG], start: { turns: 26, gap: 2.5, wire: 0.8 }, free: 1, why: why(1) }
const TURNS: Task = { core: TALL, mains: [SAG], start: { turns: 38, gap: 2.2, wire: 1.3 }, free: 2, why: why(2) }
const GAP: Task = { core: LOW, mains: [SAG], start: { turns: 26, gap: 0.5, wire: 1.4 }, free: 3, why: why(3) }

function Heat({ copper, iron }: { copper: number; iron: number }) {
  const MOST = 10
  const width = (w: number, room: number) => ({ width: `${Math.min(room, w / MOST) * 100}%` })
  return (
    <div className="g-meter">
      <div className="g-meter-head">
        <span>发热</span>
        <strong>{copper + iron > 99 ? '>99' : (copper + iron).toFixed(1)} W</strong>
      </div>
      <div className="g-meter-bar choke-heat">
        <i className="is-copper" style={width(copper, 0.9)} />
        <i className="is-iron" style={width(iron, 1 - Math.min(0.9, copper / MOST))} />
      </div>
      <small className="choke-split">
        <span>铜损 {copper > 99 ? '>99' : copper.toFixed(1)}</span>
        <span>铁损 {iron.toFixed(1)}</span>
      </small>
    </div>
  )
}

function Choke({ step, nextStep, win, fail, live, kept, task }: RoundProps & { task: Task }) {
  const { core, start: given, free } = task
  const vac = task.mains[step]
  const [wire, setWire] = useKept(kept, 'wire', given.wire)
  const [turns, setTurns] = useKept(kept, 'turns', given.turns)
  const [gap, setGap] = useKept(kept, 'gap', given.gap)
  const [going, setGoing] = useState(false)
  const part = { core, turns, gap: gap / 1e3, wire: wire / 1e3 }
  const { layers, room, fits } = packing(core, turns, part.wire)

  const s = useSim(live, () => ({ t: 0, temp: MORNING, air: MORNING, over: 0, hot: 0, end: '' as '' | Trouble, after: 0, party: 0 }), (s, dt) => {
    if (!going) return
    if (s.end !== '') {
      s.after += dt
      if (s.after > 1) fail(task.why[s.end])
      return
    }
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      if (step === task.mains.length - 1) {
        const { copper, iron, fill } = look(part, vac, s.temp)
        const what = [`线 ${wire.toFixed(1)} mm`, `${turns} 匝`, `缝 ${gap.toFixed(1)} mm`].slice(0, free).join('，')
        return win(`你的方案：${what}。最热 ${s.temp.toFixed(0)} °C，磁芯装到 ${Math.round(fill * 100)}%，铜损 ${copper.toFixed(1)} W，铁损 ${iron.toFixed(1)} W。`)
      }
      Object.assign(s, { t: 0, temp: MORNING, air: MORNING })
      setGoing(false)
      return nextStep()
    }
    s.t += dt
    s.air = MORNING + (AIR - MORNING) * Math.min(1, s.t / 1.5)
    const aim = heading(part, vac, s.temp, s.air)
    s.temp = ease(s.temp, Math.min(aim, 260), dt, 0.9)
    const now = look(part, vac, s.temp)
    if (now.peak > LIMIT) {
      s.over += dt
      // Long enough to see the spike on the wave.
      if (s.over > 0.7) s.end = now.straight > LIMIT ? 'ripple' : look(part, vac, MORNING).peak > LIMIT ? 'full' : 'warm'
      return
    }
    // Shown in whole degrees, so 100.4 still reads as 100.
    s.hot = s.temp > HOT + 0.5 ? s.hot + dt : 0
    if (s.hot > 0.3) s.end = 'hot'
    else if (s.t > 4 && Math.abs(aim - s.temp) < 0.4 && s.hot === 0) {
      if (now.fill > SAFE_FILL) s.end = 'edge'
      else s.party = 0.7
    }
  })

  const p = look(part, vac, s.temp)
  const burnt = s.end !== '' && s.end !== 'hot' && s.end !== 'edge'
  const risky = p.peak > LIMIT
  const start = () => fits && setGoing(true)
  const edge = (high: boolean) => p.band.map(([x, low, top]): [number, number] => [x, high ? top : low])
  return (
    <>
      <div className={`g-stage choke-stage${free > 1 ? ' is-tight' : ''}`}>
        <div className="g-panel g-scene choke-scene">
          <CutOpen
            core={core}
            turns={turns}
            gap={gap}
            wire={wire}
            fill={burnt ? 0 : p.fill}
            celsius={s.temp}
            vac={vac}
            air={s.air}
            mood={burnt ? 'dead' : risky || s.temp > HOT - 5 || p.fill > SAFE_FILL ? 'worried' : 'happy'}
            burnt={burnt}
          />
        </div>
        <div className="choke-side">
          <Plot
            title="半个市电周期里的电流"
            summary={`最高电流 ${p.peak.toFixed(1)} 安，上限 ${LIMIT} 安`}
            x={[0, 1]}
            y={[-4, 34]}
            bands={[{ from: LIMIT, to: 34, tone: 'warn' }]}
            traces={[{ points: edge(true), tone: risky ? 'second' : 'main' }, { points: edge(false), tone: risky ? 'second' : 'main' }]}
            marks={[{ at: LIMIT, text: `管子的上限 ${LIMIT} A`, tone: 'second' }]}
          >
            {(px, py) => (
              <path className="choke-band" d={`${[...edge(true), ...edge(false).reverse()].map(([x, a], i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(a).toFixed(1)}`).join('')}Z`} />
            )}
          </Plot>
          <div className="g-panel choke-meters">
            <Meter label="温度" value={s.temp - 20} max={110} text={`${s.temp > 199 ? '>200' : s.temp.toFixed(0)} °C`} goal={[0, HOT - 20]} goalText={going ? `不超过 ${HOT} °C` : '通电以后才知道'} />
            <Meter label={free > 1 ? '电流' : '最高电流'} value={p.peak} max={LIMIT * 1.5} text={`${p.peak > 99 ? '>99' : p.peak.toFixed(1)} A`} goal={[0, LIMIT]} goalText={free > 1 ? `最高 ${LIMIT} A` : `不超过 ${LIMIT} A`} />
            {free > 1 ? <Meter label="磁芯" value={p.fill} max={1.4} text={burnt ? '—' : `${Math.round(p.fill * 100)}%`} goal={[0, SAFE_FILL]} goalText="热时不超过 85%" /> : null}
            <Meter label="窗口" value={layers} max={room * 1.6} text={fits ? '绕得下' : '绕不下'} goal={[0, room]} goalText={`要 ${layers} 层，放得下 ${room} 层`} />
            <Heat copper={p.copper} iron={p.iron} />
          </div>
        </div>
      </div>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && start()}>
          <div className="g-sliders choke-sliders">
            <Slider compact={free > 1} disabled={going} label="线径" hint={free > 1 ? '粗了更凉，更占地方' : '一束细线的粗细'} unit="mm" value={wire} onChange={setWire} min={0.8} max={3} step={0.1} format={(v) => v.toFixed(1)} />
            {free > 1 ? <Slider compact disabled={going} label="匝数" hint="多了电流更平，线更长" unit="匝" value={turns} onChange={setTurns} min={10} max={40} /> : null}
            {free > 2 ? (
              <Slider compact disabled={going} label="气隙" hint="宽了更难饱和" unit="mm" value={gap} onChange={setGap} min={0} max={3} step={0.1} format={(v) => v.toFixed(1)} />
            ) : null}
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going || !fits}>
            {fits ? '通电' : '绕不下'}
          </button>
        </div>
      </Dock>
    </>
  )
}

const PickWire = (p: RoundProps) => <Choke {...p} task={WIRE} />
const PickTurns = (p: RoundProps) => <Choke {...p} task={TURNS} />
const PickGap = (p: RoundProps) => <Choke {...p} task={GAP} />

const ROUNDS: Round[] = [
  {
    id: 'wire',
    name: '线径',
    goals: ['选一种线，装得进窗口，又不过热', '电网电压掉到最低，电流更大，再选一次'],
    View: PickWire,
    won: {
      title: '最热的时候也撑住了',
      text: '线越粗，电阻越小，铜损越低，可窗口就这么大。输出功率不变，电网电压越低，输入电流越大，所以要按最低的电压来选线。',
      terms: '电流在线里产生的热，叫“铜损”。磁通来回摆动，磁芯也会发热，叫“铁损”。',
    },
  },
  {
    id: 'turns',
    name: '匝数',
    goals: ['匝数归你选：不过热，磁芯不超过 85%'],
    View: PickTurns,
    won: {
      title: '匝数刚刚好',
      text: '匝数太少，电感量小，电流起伏大，铁损也高。匝数太多，窗口只装得下细线，铜损高，磁芯也更容易饱和。',
      terms: '这只电感里铜损是大头，因为电流起伏只占一小部分。换一种电路，大头可能是铁损。',
    },
  },
  {
    id: 'gap',
    name: '气隙',
    goals: ['机箱矮了一截，换了矮磁芯，三样都归你配'],
    View: PickGap,
    won: {
      title: '矮机箱也装下了',
      text: '气隙太窄，磁芯会饱和；太宽，电感量变小，电流起伏变大。真机上，气隙旁边的线还会额外发热，要离远一点，这一项游戏没有算。磁芯换小以后，窗口也小了，能选的组合更少。',
      terms: '体积、发热、饱和，三样互相牵制。设计电感，就是在中间找一个都过得去的点。',
    },
  },
]

export default function ChokeGame({ onComplete }: GameProps) {
  return <Game title="电感设计" rounds={ROUNDS} onComplete={onComplete} />
}
