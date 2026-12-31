import { useMemo, type ReactNode } from 'react'
import { useSize } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import type { Cycle } from './physics'
import { DEGREES, GAPS, HIGH, LIMIT, LOW, PLENTY, restOf, SPARE, turned } from './tasks'

const SIDE = 14
const TOP = 28

type Draw = (at: { px: (x: number) => number; py: (y: number) => number; width: number; floor: number }) => ReactNode
type PlotProps = { title: string; summary: string; x: [number, number]; y: [number, number]; ticks: number[]; unit: string; children: Draw }

/** A small plot under the drawing, with the number of the question it answers. */
function Under({ title, summary, x, y, ticks, unit, children }: PlotProps) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const floor = height - 17
  const px = (v: number) => SIDE + ((v - x[0]) / (x[1] - x[0])) * (width - 2 * SIDE)
  const py = (v: number) => floor - ((v - y[0]) / (y[1] - y[0])) * (floor - TOP)
  return (
    <div ref={ref} className="g-panel ps-under">
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={summary}>
          {children({ px, py, width, floor })}
          <path className="ps-floor" d={`M${SIDE} ${floor}H${width - SIDE}`} />
          {ticks.map((t) => <text key={t} className="s-text" x={px(t)} y={height - 4} textAnchor="middle">{t}</text>)}
          <text className="s-text" x={width - SIDE} y={height - 4} textAnchor="end">{unit}</text>
        </svg>
      ) : null}
      <p className="s-title"><b className="s-no">4</b>{title}</p>
    </div>
  )
}

const line = (points: [number, number][]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

/** Output against phase shift. `secret` while that is still the question. */
export function Climb({ degrees, cycle, secret }: { degrees: number; cycle: Cycle; secret?: boolean }) {
  const curve = useMemo(() => Array.from({ length: 31 }, (_, i) => {
    const d = DEGREES[0] + ((DEGREES[1] - DEGREES[0]) * i) / 30
    return [d, turned(d).volts] as [number, number]
  }), [])
  const good = cycle.volts >= LOW && cycle.volts <= HIGH
  const volts = `${cycle.volts.toFixed(1)} V`
  return (
    <Under
      title={secret ? '错开多少，输出多高？' : '错开越多，输出越高'}
      summary={`错开 ${degrees} 度，输出 ${volts}`}
      x={[45, 180]} y={[0, 66]} ticks={[90, 135]} unit="180°"
    >
      {({ px, py, width, floor }) => (
        <>
          {secret ? null : <path className="ps-ground" d={`${line(curve.map(([d, v]) => [px(d), py(v)]))}V${floor}H${px(DEGREES[0])}Z`} />}
          <rect className="g-band is-goal" x={SIDE} width={width - 2 * SIDE} y={py(HIGH)} height={py(LOW) - py(HIGH)} />
          <text className="s-text is-limit" x={SIDE + 6} y={py(LOW) + 14}>本例 {LOW}～{HIGH} V</text>
          {secret ? null : <path className="ps-curve" d={line(curve.map(([d, v]) => [px(d), py(v)]))} />}
          <g className={`ps-mark${good ? ' is-good' : ''}`}>
            <circle cx={px(degrees)} cy={py(cycle.volts)} r="7" />
            <text x={px(degrees) + (degrees > 135 ? -12 : 12)} y={py(cycle.volts) + (degrees > 135 ? -6 : 18)} textAnchor={degrees > 135 ? 'end' : 'start'}>{volts}</text>
          </g>
        </>
      )}
    </Under>
  )
}

/** Volts left on the switch of each leg after the other one opened, and where it closes. */
export function Fall({ cycle, nanos }: { cycle: Cycle; nanos: number }) {
  const { left, right } = useMemo(() => ({ left: restOf('left', cycle), right: restOf('right', cycle) }), [cycle])
  const { vbus } = cycle.setting
  const at = (wave: number[], ns: number) => wave[Math.min(wave.length - 1, Math.round(ns / 2))]
  const points = (wave: number[]) => wave.filter((_, i) => i % 2 === 0 && i * 2 <= GAPS[1]).map((v, i): [number, number] => [i * 4, v])
  const rest = left.rest
  const safe = rest && rest.to - rest.from > 2 * SPARE ? [rest.from + SPARE, Math.min(GAPS[1], rest.to - SPARE)] : undefined
  const over = at(left.wave, nanos)
  return (
    <Under
      title="断开以后，两端还剩多少"
      summary={`空档 ${nanos} 纳秒，左边还剩 ${over.toFixed(0)} 伏，右边还剩 ${at(right.wave, nanos).toFixed(0)} 伏`}
      x={[0, GAPS[1]]} y={[0, vbus * 1.02]} ticks={[100, 200, 300]} unit={`${GAPS[1]} ns`}
    >
      {({ px, py, floor }) => (
        <>
          {safe ? <rect className="g-band is-goal" x={px(safe[0])} width={px(safe[1]) - px(safe[0])} y={TOP - 4} height={floor - TOP + 4} /> : null}
          <path className="ps-curve is-other" d={line(points(right.wave).map(([t, v]) => [px(t), py(v)]))} />
          <path className="ps-curve" d={line(points(left.wave).map(([t, v]) => [px(t), py(v)]))} />
          <path className="ps-fence" d={`M${px(nanos)} ${TOP - 4}V${floor}`} />
          <text className="s-text" x={px(0) + 4} y={floor - 6}>虚线：右边</text>
          <g className={`ps-mark${over < 8 ? ' is-good' : ' is-bad'}`}>
            <circle cx={px(nanos)} cy={py(over)} r="7" />
            <text x={px(nanos) + (nanos > 280 ? -12 : 12)} y={over > 0.9 * vbus ? py(over) + 22 : Math.min(floor - 12, py(over) + 5)} textAnchor={nanos > 280 ? 'end' : 'start'}>左边 {over.toFixed(0)} V</text>
          </g>
        </>
      )}
    </Under>
  )
}

/** The two things a coil has to do. `name` says whose numbers these are when nothing runs yet. */
export function Needs({ plenty, degrees, short, name }: { plenty: number; degrees: number; short: boolean; name?: string }) {
  return (
    <div className={`g-panel ps-needs${name ? ' is-old' : ''}`}>
      <p className="s-title"><b className="s-no">4</b>{name ? `${name}的结果` : '两头都要够'}</p>
      <Meter
        label="深夜电流" value={plenty} max={2} goal={[PLENTY, 9]}
        text={`${(plenty * 100).toFixed(0)}%`} goalText={`本例要 ${(PLENTY * 100).toFixed(0)}%，刚好到 0 是 100%`}
      />
      <Meter
        label="停电移相角" value={degrees - 90} max={90} goal={[0, LIMIT - 90]}
        text={short ? '到头也不够' : `${degrees.toFixed(0)}°`} goalText={`本例最多 ${LIMIT}°`}
      />
    </div>
  )
}
