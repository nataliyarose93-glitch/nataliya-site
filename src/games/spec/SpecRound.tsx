import { useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useKept, useSim, useSize } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Slider } from '../kit/Slider'
import { Stall, type Mood } from './art'
import {
  ampsAt, COOL_SPARE, judge, lossOf, mainsAt, NIGHT, peakAmps, POWER, powerAt, priceOf, RANGE, RUSH, SOCKET, SOCKET_GOAL, STALL, wantedAt, WISH, within,
  type Report, type Spec, type Task,
} from './physics'

const EVENING_SECONDS = 7.5
const DAY_SECONDS = 2.6
const LOOK = 1

const pc = (v: number) => String(Number(v.toFixed(1)))
const watts = (v: number) => `${Math.round(v)} W`

function failureOf(spec: Spec, task: Task, { verdict }: Report, volts: number) {
  switch (verdict) {
    case 'price':
      return {
        title: '老板付不起',
        hint: `效率 ${pc(spec.efficiency)}%，报价 ${priceOf(spec.efficiency)} 枚金币，老板只有 ${task.coins} 枚。越接近 100%，每多半个点就贵得越多。够用就好，往下调。`,
      }
    case 'melt':
      return {
        title: '冰淇淋化了',
        hint: `效率 ${pc(spec.efficiency)}%，满载时有 ${watts(lossOf(spec.efficiency))} 变成热，机柜只带得走 ${watts(task.cooling)}。把效率定高一点，热就少了。`,
      }
    case 'socket':
      return {
        title: '插头过热了',
        hint: `电网掉到 ${Math.round(volts)} V 还要这么多功率，插座得给 ${ampsAt(volts, powerAt(volts, spec.knee), spec.efficiency).toFixed(1)} A，专用插座只有 16 A。断路器可能很久都不跳，插头和电线先烫坏，可能起火。让它在更高的电压就开始少输出。`,
      }
    default:
      return {
        title: '人最多的时候没劲了',
        hint: `高峰时电网还有 ${Math.round(volts)} V，合同却写着 ${spec.knee} V 以上才给满功率，冰淇淋机转不动，客人走了。把满功率最低电压定低一点。`,
      }
  }
}

const slimText = ({ slimIn }: Report, spec: Spec) =>
  slimIn === 'heat'
    ? '热刚刚好带得走，天再热一点就化了。效率再高半个点。'
    : slimIn === 'amps'
      ? `最大电流 ${peakAmps(spec).toFixed(2)} A，离 16 A 太近。留到 15.5 A 以下。`
      : '高峰时刚刚好够，电网再低一点就没劲了。至少比高峰时的最低点再低 3 V。'

const contractOf = ({ efficiency, knee }: Spec, evening: boolean) =>
  evening ? `合同写着：${knee} V 以上输出 3 kW，再低就少输出；220 V 满载时效率不低于 ${pc(efficiency)}%。` : `合同写着：220 V、满载 3 kW 时，效率不低于 ${pc(efficiency)}%。`

/** Last night's mains voltage, with the line that the contract draws through it. */
function Log({ width, height, task, knee, now, ran }: { width: number; height: number; task: Task; knee: number; now: number; ran: boolean }) {
  const evening = task.evening!
  const top = 22
  const floor = height - 8
  const x = (t: number) => 6 + t * (width - 12)
  const y = (v: number) => floor - ((v - 172) / 58) * (floor - top)
  const points = Array.from({ length: 101 }, (_, i) => i / 100)
  const path = (to: number) => points.filter((t) => t <= to).map((t, i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(mainsAt(evening, t)).toFixed(1)}`).join('')
  const at = Math.max(top + 4, Math.min(floor, y(knee)))
  const low = (v: number, t: number) => (
    <text className="sp-text is-volts" x={x(t)} y={y(v) - 9} textAnchor="middle">
      {v} V
    </text>
  )
  return (
    <g>
      <rect className="sp-rush" x={x(RUSH[0])} width={x(RUSH[1]) - x(RUSH[0])} y={top - 4} height={floor - top + 8} rx="6" />
      <rect className="sp-night" x={x(NIGHT[0])} width={x(NIGHT[1]) - x(NIGHT[0])} y={top - 4} height={floor - top + 8} rx="6" />
      <text className="sp-text" x={x((RUSH[0] + RUSH[1]) / 2)} y="13" textAnchor="middle">高峰：要满功率</text>
      <text className="sp-text" x={x((NIGHT[0] + NIGHT[1]) / 2)} y="13" textAnchor="middle">夜里：慢点也行</text>
      <path className="sp-mains is-log" d={path(1)} />
      {ran ? <path className="sp-mains" d={path(now)} /> : null}
      <path className="sp-knee" d={`M0 ${at}H${width}`} />
      {low(evening.rush, 0.33)}
      {low(evening.night, 0.75)}
      <text className="sp-text is-knee" x="8" y={knee > 184 ? at + 16 : at - 6}>≥ {knee} V 满功率</text>
      {ran ? <circle className="sp-now" cx={x(now)} cy={y(mainsAt(evening, now))} r="6" /> : null}
    </g>
  )
}

function Customer({ task, step, last, live, win, nextStep, fail, kept, both }: RoundProps & { task: Task; last: boolean; both: boolean }) {
  const [efficiency, setEfficiency] = useKept(kept, `${step} efficiency`, task.given?.efficiency ?? WISH.efficiency)
  const [knee, setKnee] = useKept(kept, `${step} knee`, WISH.knee)
  const [ran, setRan] = useState(false)
  const [running, setRunning] = useState(false)
  const [runs, setRuns] = useState(0)
  const [message, setMessage] = useState('')
  const [box, { width, height }] = useSize<HTMLDivElement>()
  const evening = task.evening
  const spec = { efficiency, knee }
  const report = judge(spec, task)
  const heat = lossOf(efficiency)
  const price = priceOf(efficiency)
  const idle = { t: 0, melt: 0, plug: 0, weak: 0, wait: 0, power: 0, amps: 0, most: 0, least: POWER, lost: '' as '' | Report['verdict'], volts: 0, over: false }

  const s = useSim(live, () => ({ run: 0, time: 0, ...idle }), (s, dt) => {
    s.time += dt
    if (!running) return
    if (s.run !== runs) Object.assign(s, idle, { run: runs })
    // A slow device can tick again before React redraws. A run still ends once.
    if (s.over) return
    if (s.lost || s.t >= 1) {
      s.wait += dt
      if (s.wait < LOOK) return
      s.over = true
      if (s.lost) return fail(failureOf(spec, task, { verdict: s.lost }, s.volts))
      setRunning(false)
      setRan(true)
      if (report.verdict === 'slim') return setMessage(slimText(report, spec))
      if (!last) return nextStep()
      return win(contractOf(spec, !!evening))
    }
    if (report.verdict === 'price') {
      s.lost = 'price'
      return
    }
    s.t = Math.min(1, s.t + dt / (evening ? EVENING_SECONDS : DAY_SECONDS))
    const volts = evening ? mainsAt(evening, s.t) : 220
    const wanted = evening ? wantedAt(s.t) : POWER
    const given = Math.min(wanted, evening ? powerAt(volts, knee) : POWER)
    s.volts = volts
    s.power = ease(s.power, given, dt, 0.12)
    s.amps = ampsAt(volts, given, efficiency)
    s.most = Math.max(s.most, s.amps)
    if (wanted === POWER && evening && within(s.t, RUSH)) s.least = Math.min(s.least, given)
    if (report.verdict === 'melt') s.melt = Math.min(1, s.melt + (dt / 1.6) * (0.7 + (heat - task.cooling) / 200))
    s.plug = Math.max(0, Math.min(1, s.plug + (s.amps > SOCKET ? dt * (0.6 + (s.amps - SOCKET) * 0.4) : -dt)))
    s.weak = evening && within(s.t, RUSH) && given < POWER - 1e-6 ? s.weak + dt : 0
    if (s.melt >= 1) s.lost = 'melt'
    else if (s.plug >= 1) s.lost = 'socket'
    else if (s.weak > 0.7) s.lost = 'weak'
  })

  const change = (set: (v: number) => void) => (v: number) => {
    set(v)
    setRan(false)
    setMessage('')
  }
  const run = () => {
    setMessage('')
    setRan(false)
    setRuns(runs + 1)
    setRunning(true)
  }

  // Until the first frame of a new run, the numbers still belong to the one before.
  const now = running && s.run === runs
  const shown = now || ran
  const measured = shown && s.most > 0
  const small = width < 560
  const chart = evening ? (small ? 112 : 142) : 0
  const scale = Math.max(0.1, Math.min((height - chart - 6) / (evening ? 150 : STALL.height), width / STALL.width))
  const rushNow = evening && now && within(s.t, RUSH)
  const lost = now ? s.lost : ''
  const mood: Mood = lost === 'price' ? 'shocked' : lost ? 'sad' : !live || (now && s.t > 0.05 && s.power > 2000 && s.plug < 0.2 && s.melt < 0.1) ? 'happy' : price > task.coins ? 'shocked' : 'calm'
  const label = evening ? `电网 ${Math.round(now ? s.volts : evening.rush)} 伏` : `发热 ${watts(heat)}，报价 ${price} 枚金币`

  const heatMeter = <Meter label="发热" value={heat} max={360} text={watts(heat)} goal={[0, task.cooling * (1 - COOL_SPARE)]} goalText={`最多带走 ${task.cooling} W，留点余量`} />
  const priceMeter = <Meter label="报价" value={price} max={2000} text={`${price} 枚`} goal={[0, task.coins]} goalText={`老板有 ${task.coins} 枚金币`} />
  return (
    <>
      <Stage wide>
        <div className={`g-scope sp-scope${evening ? ' is-evening' : ''}${now && evening && s.t > NIGHT[0] - 0.03 ? ' is-night' : ''}`} ref={box}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" aria-label={label}>
              {evening ? <Log width={width} height={chart} task={task} knee={knee} now={now ? s.t : 1} ran={shown} /> : null}
              <g transform={`translate(${(width - STALL.width * scale) / 2} ${height - STALL.height * scale + (evening ? 6 * scale : 0)}) scale(${scale})`}>
                <Stall
                  time={s.time}
                  melt={now ? s.melt : 0}
                  heat={Math.min(1, heat / 330)}
                  plug={now ? s.plug : 0}
                  power={now ? s.power / POWER : 0}
                  queue={rushNow ? (s.lost ? 1 : 2) : 0}
                  mood={mood}
                  price={price}
                  coins={evening && !both ? 0 : task.coins}
                  night={!!(evening && now && s.t > NIGHT[0] - 0.03)}
                  on={now && s.lost !== 'price' && s.lost !== 'socket'}
                />
              </g>
            </svg>
          ) : null}
        </div>
        <div className="sp-meters">
          {evening ? (
            <>
              <Meter label="最大电流" value={measured ? s.most : 0} max={20} text={measured ? `${s.most.toFixed(2)} A` : '？'} goal={[0, SOCKET_GOAL]} goalText="插座 16 A，留点余量" />
              <Meter label="高峰输出" value={measured ? s.least : 0} max={3400} text={measured ? `${(s.least / 1000).toFixed(2)} kW` : '？'} goal={[POWER, 3400]} goalText="要满 3 kW" />
            </>
          ) : null}
          {!evening || both ? <>{heatMeter}{priceMeter}</> : null}
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row">
          <div className="g-sliders">
            {task.given?.efficiency ? null : (
              <Slider label="效率目标" hint="220 V、满载 3 kW 时，至少要多少" unit="%" value={efficiency} onChange={change(setEfficiency)} min={RANGE.efficiency[0]} max={RANGE.efficiency[1]} step={RANGE.efficiency[2]} format={(v) => v.toFixed(1)} ends={both ? undefined : ['热得多', '贵得多']} disabled={running} compact={both} />
            )}
            {evening ? (
              <Slider label="满功率最低电压" hint="到这里为止都给满功率，再低就少输出" unit="V" value={knee} onChange={change(setKnee)} min={RANGE.knee[0]} max={RANGE.knee[1]} step={RANGE.knee[2]} ends={both ? undefined : ['电流大', '早早没劲']} disabled={running} compact={both} />
            ) : null}
          </div>
          <button type="button" className="g-btn" onClick={run} disabled={running}>
            签合同，开张
          </button>
        </div>
        <p className="sp-tip" aria-live="polite">{message}</p>
      </Dock>
    </>
  )
}

export const SpecRound = ({ tasks, both = false, ...round }: RoundProps & { tasks: Task[]; both?: boolean }) => (
  <Customer key={round.step} {...round} task={tasks[round.step]} last={round.step === tasks.length - 1} both={both} />
)
