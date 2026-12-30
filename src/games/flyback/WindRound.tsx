import { useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { Gadget, Scene, type Kind } from './art'
import { layout } from './layout'
import { FULL_AMPS, PRIMARY_TURNS, steady } from './physics'

/** The switch stays closed for the same share of the time in every try. */
const DUTY = 0.217
const TURNS: [number, number] = [2, 16]
const RUN = 2.3
const CUSTOMERS: { kind: Kind; name: string; rated: number }[] = [
  { kind: 'driver', name: '小控', rated: 12 },
  { kind: 'chip', name: '芯片', rated: 5 },
  { kind: 'fan', name: '风扇', rated: 24 },
]
const WATTS = 30
const TOO_HIGH = 1.12
const CLOSE = 0.08
const TOP = 32

/** Round 2: the ratio alone. Every try leaves a dot, so the third customer can be worked out. */
export function WindTheCoil({ step, nextStep, win, fail, live, kept }: RoundProps) {
  const [turns, setTurns] = useKept(kept, 'turns', 4)
  const [going, setGoing] = useState(false)
  const [low, setLow] = useState<number>()
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const still = useReducedMotion()
  const { kind, name, rated } = CUSTOMERS[step]
  const once = step === CUSTOMERS.length - 1
  const result = steady(turns, DUTY, rated ** 2 / WATTS)
  const verdict = result.volts > rated * TOO_HIGH ? 'high' : Math.abs(result.volts / rated - 1) <= CLOSE ? 'good' : 'low'

  const s = useSim(live, () => ({ volts: 0, t: 0, time: 0, burnt: false }), (s, dt) => {
    if (!still) s.time += dt
    if (!going) {
      if (low === undefined) s.volts = ease(s.volts, 0, dt, 0.2)
      return
    }
    s.t += dt
    if (!s.burnt) s.volts = ease(s.volts, result.volts, dt, 0.38)
    if (s.volts > rated * TOO_HIGH) s.burnt = true
    if (s.t < RUN) return
    kept.set(`dot${turns}`, result.volts)
    if (verdict === 'high')
      return fail({ title: `${result.volts.toFixed(1)} V，${name}烧了`, hint: `${name}只能用 ${rated} V。右边的圈数少一点，电压就低一点。` })
    if (verdict === 'low' && once)
      return fail({ title: `只有 ${result.volts.toFixed(1)} V，风扇转不动`, hint: '看那排点：每多绕一圈，电压高出差不多 1.8 V。算一算再绕。' })
    s.t = 0
    setGoing(false)
    if (verdict === 'low') return setLow(result.volts)
    setLow(undefined)
    if (once) return win(`左边 ${PRIMARY_TURNS} 圈，右边 ${turns} 圈，匝比就是 ${(PRIMARY_TURNS / turns).toFixed(1)}。`)
    nextStep()
  })

  const L = layout(width, height)
  const beat = (s.t * 2.6) % 1
  const on = going && beat < 0.4
  const amps = !going || s.burnt ? 0 : FULL_AMPS * 0.8 * (beat < 0.4 ? beat / 0.4 : Math.max(0, 1 - (beat - 0.4) / 0.5))
  const chart = { left: 34, right: width - 12, top: L.scene + 12, bottom: height - 20 }
  const x = (n: number) => chart.left + ((n - 1) / (TURNS[1] - 0.5)) * (chart.right - chart.left)
  const y = (v: number) => chart.bottom - (v / TOP) * (chart.bottom - chart.top)
  const dots = [...kept].filter(([k]) => k.startsWith('dot')).map(([k, v]) => [Number(k.slice(3)), v])
  const good = going && verdict === 'good' && s.t > 1.2
  const start = () => {
    setLow(undefined)
    setGoing(true)
  }
  return (
    <>
      <Stage wide>
        <div className="g-scope puff-scene" ref={ref}>
          {width > 0 ? (
            <svg width={width} height={height} role="img" data-volts={s.volts.toFixed(2)} aria-label={`左边 ${PRIMARY_TURNS} 圈，右边 ${turns} 圈，${name}要 ${rated} 伏${dots.map(([n, v]) => `，试过 ${n} 圈得到 ${v.toFixed(1)} 伏`).join('')}`}>
              <Scene L={L} amps={amps} on={on} turns={turns} time={s.time} mood="happy">
                <Gadget L={L} kind={kind} volts={s.volts} max={rated * 1.5} band={[rated * (1 - CLOSE), rated * (1 + CLOSE)]} spin={good && !still ? s.t : 0}
                  mood={s.burnt ? 'dead' : good ? 'happy' : 'sleepy'} />
              </Scene>
              <text className="puff-note is-main" x={L.fish.x - L.fish.rest - 8} y={L.fish.y - L.fish.rest - 12} textAnchor="end">左 {PRIMARY_TURNS} 圈</text>
              <text className="puff-note is-second" x={L.fish.x + L.fish.rest - 6} y={L.fish.y - L.fish.rest - 12}>右 {turns} 圈</text>

              <rect x="0" y={L.scene} width={width} height={height - L.scene} fill="var(--g-surface)" />
              <path d={`M0 ${L.scene}H${width}`} stroke="var(--g-tint-border)" strokeWidth="1.5" />
              <rect x={chart.left} width={chart.right - chart.left} y={y(rated * (1 + CLOSE))} height={y(rated * (1 - CLOSE)) - y(rated * (1 + CLOSE))} fill="var(--g-ok-fill)" opacity="0.28" />
              <text className="puff-note is-ok" x={chart.right - 4} y={rated > 20 ? y(rated * (1 - CLOSE)) + 14 : y(rated * (1 + CLOSE)) - 5} textAnchor="end">{name}要 {rated} V</text>
              <path d={`M${chart.left} ${chart.top}V${chart.bottom}H${chart.right}`} fill="none" stroke="var(--g-guide)" strokeWidth="1.5" />
              {[0, 10, 20, 30].map((v) => (
                <text key={v} className="puff-tick" x={chart.left - 5} y={y(v) + 4} textAnchor="end">{v}</text>
              ))}
              {[2, 4, 6, 8, 10, 12, 14, 16].map((n) => (
                <text key={n} className="puff-tick" x={x(n)} y={height - 6} textAnchor="middle">{n}{n === 16 ? ' 圈' : ''}</text>
              ))}
              <path d={`M${x(turns)} ${chart.top}V${chart.bottom}`} stroke="var(--g-second)" strokeWidth="2" strokeDasharray="4 4" />
              {dots.map(([n, v]) => (
                <circle key={n} cx={x(n)} cy={y(v)} r="5.5" fill="var(--g-second)" stroke="var(--g-surface)" strokeWidth="2" />
              ))}
              {going ? <circle cx={x(turns)} cy={y(Math.min(TOP, s.volts))} r="7" fill="var(--g-surface)" stroke="var(--g-second)" strokeWidth="4" /> : null}
            </svg>
          ) : null}
          <span className="g-plot-title">
            {good ? '正好！' : going ? '通电了…' : low !== undefined ? `只有 ${low.toFixed(1)} V，它没醒。再绕几圈` : once ? '看点猜圈数，只能通电一次' : '橙色条纹，就是右边的线圈'}
          </span>
        </div>
      </Stage>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && !going && start()}>
          <Slider label="右边绕几圈" hint={`左边一直是 ${PRIMARY_TURNS} 圈`} unit="圈" value={turns} onChange={setTurns} min={TURNS[0]} max={TURNS[1]} disabled={going} />
          <button type="button" className="g-btn" onClick={start} disabled={going}>通电</button>
        </div>
      </Dock>
    </>
  )
}
