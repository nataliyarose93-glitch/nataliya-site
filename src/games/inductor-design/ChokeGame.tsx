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
/** What the insulation of the wire survives, °C. */
const HOT = 100
const MORNING = 25
/** Mains voltage: normal, and as low as it may get. */
const NORMAL = 220
const SAG = 176

type Job = { core: Core; vac: number }
const WIRE_JOBS: Job[] = [
  { core: TALL, vac: NORMAL },
  { core: TALL, vac: SAG },
]
const DESIGN_JOBS: Job[] = [
  { core: TALL, vac: SAG },
  { core: LOW, vac: SAG },
]
/** A sound core for the round that is only about wire. */
const GIVEN = { turns: 26, gap: 2 }

type Trouble = 'ripple' | 'full' | 'warm' | 'hot'
const WHY: Record<Trouble, Failure> = {
  ripple: { title: '电流起伏太大，管子烧了', hint: '电感量太小。多绕几匝，或者把气隙开窄一点。真机上，管子可能当场炸裂。' },
  full: { title: '磁芯饱和，电流猛冲', hint: '磁芯满了。气隙开宽一点，或者少绕几匝。真机上，管子可能当场炸裂。' },
  warm: { title: '越来越热，磁芯饱和了', hint: '刚开机没事，热了才饱和：铁氧体越热越容易满。气隙开宽一点，或者让它凉一点。' },
  hot: { title: '线圈过热，绝缘烧坏了', hint: '铜损太高。线粗一点；绕不下，就少绕几匝。' },
}
/** The first round has nothing to change but the wire. */
const TOO_THIN: Failure = { title: '线圈过热，绝缘烧坏了', hint: '线太细，电阻大，铜损高。换粗一点的线。' }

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

function Choke({ step, nextStep, win, fail, live, kept, jobs, design }: RoundProps & { jobs: Job[]; design: boolean }) {
  const [wire, setWire] = useKept(kept, 'wire', design ? 1.8 : 0.8)
  const [wound, setTurns] = useKept(kept, 'turns', design ? 34 : GIVEN.turns)
  const [cut, setGap] = useKept(kept, 'gap', design ? 0.5 : GIVEN.gap)
  const [going, setGoing] = useState(false)
  const { core, vac } = jobs[step]
  const turns = design ? wound : GIVEN.turns
  const gap = design ? cut : GIVEN.gap
  const part = { core, turns, gap: gap / 1e3, wire: wire / 1e3 }
  const { layers, room, fits } = packing(core, turns, part.wire)

  const s = useSim(live, () => ({ t: 0, temp: MORNING, air: MORNING, over: 0, hot: 0, end: '' as '' | Trouble, after: 0, party: 0 }), (s, dt) => {
    if (!going) return
    if (s.end !== '') {
      s.after += dt
      if (s.after > 1) fail(design ? WHY[s.end] : TOO_THIN)
      return
    }
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      if (step === jobs.length - 1) {
        const { copper, iron } = look(part, vac, s.temp)
        const what = design ? `${turns} 匝，缝 ${gap.toFixed(1)} mm，线 ${wire.toFixed(1)} mm` : `线 ${wire.toFixed(1)} mm`
        return win(`你的方案：${what}。最热 ${s.temp.toFixed(0)} °C，铜损 ${copper.toFixed(1)} W，铁损 ${iron.toFixed(1)} W。`)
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
    else if (s.t > 4 && Math.abs(aim - s.temp) < 0.4 && s.hot === 0) s.party = 0.7
  })

  const p = look(part, vac, s.temp)
  const burnt = s.end !== '' && s.end !== 'hot'
  const scorched = s.end === 'hot'
  const risky = p.peak > LIMIT
  const start = () => fits && setGoing(true)
  const edge = (high: boolean) => p.band.map(([x, low, top]): [number, number] => [x, high ? top : low])
  return (
    <>
      <div className={`g-stage choke-stage${design ? ' is-tight' : ''}`}>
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
            mood={burnt ? 'dead' : risky || s.temp > HOT - 5 ? 'worried' : 'happy'}
            burnt={burnt}
            scorched={scorched}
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
            <Meter label="最高电流" value={p.peak} max={LIMIT * 1.5} text={`${p.peak > 99 ? '>99' : p.peak.toFixed(1)} A`} goal={[0, LIMIT]} goalText={`不超过 ${LIMIT} A`} />
            <Meter label="窗口" value={layers} max={room * 1.6} text={fits ? '绕得下' : '绕不下'} goal={[0, room]} goalText={`要 ${layers} 层，放得下 ${room} 层`} />
            <Heat copper={p.copper} iron={p.iron} />
          </div>
        </div>
      </div>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && start()}>
          <div className="g-sliders choke-sliders">
            {design ? (
              <>
                <Slider compact disabled={going} label="匝数" hint="多了更平，也更长" unit="匝" value={turns} onChange={setTurns} min={10} max={40} />
                <Slider compact disabled={going} label="气隙" hint="宽了更难饱和" unit="mm" value={gap} onChange={setGap} min={0} max={3} step={0.1} format={(v) => v.toFixed(1)} />
              </>
            ) : null}
            <Slider compact={design} disabled={going} label="线径" hint={design ? '粗了更凉，更占地方' : '一束细线的粗细'} unit="mm" value={wire} onChange={setWire} min={0.8} max={3} step={0.1} format={(v) => v.toFixed(1)} />
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going || !fits}>
            {fits ? '通电' : '绕不下'}
          </button>
        </div>
      </Dock>
    </>
  )
}

const PickWire = (p: RoundProps) => <Choke {...p} jobs={WIRE_JOBS} design={false} />
const Design = (p: RoundProps) => <Choke {...p} jobs={DESIGN_JOBS} design />

const ROUNDS: Round[] = [
  {
    id: 'wire',
    name: '选线',
    goals: ['选一种线，装得进窗口，又不过热', '电网电压掉到最低，电流更大，再选一次'],
    View: PickWire,
    won: {
      title: '最热的时候也撑住了',
      text: '线越粗，电阻越小，铜损越低，可窗口就这么大。输出功率不变，电网电压越低，输入电流越大，所以要按最低的电压来选线。',
      terms: '电流在线里产生的热，叫“铜损”。磁通来回摆动，磁芯也会发热，叫“铁损”。',
    },
  },
  {
    id: 'design',
    name: '设计',
    goals: ['匝数、气隙和线径，自己配一只', '机箱矮了一截，磁芯也得换矮的'],
    View: Design,
    won: {
      title: '矮机箱也装下了',
      text: '匝数太少，电流起伏大，铁损也高；匝数太多，线又长又细，铜损高，还容易饱和。气隙挡住饱和，线径压住铜损。磁芯小了，能选的就更少。',
      terms: '这只电感里铜损是大头，因为电流里起伏只占小部分。换一种电路，大头可能是铁损。',
    },
  },
]

export default function ChokeGame({ onComplete }: GameProps) {
  return <Game title="电感设计" rounds={ROUNDS} onComplete={onComplete} />
}
