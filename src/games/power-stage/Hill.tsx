import { useMemo } from 'react'
import { useSize } from '../kit/hooks'
import { curveOf, type Setting } from '../llc/cycle'
import { readCurve } from '../llc/physics'
import { CLEAR, edgeOf, HERTZ, HIGH, LOW, voltsAt } from '../llc/tasks'
import { CHIP, NAMES, NATURAL, type Leg } from './tasks'

const VOLTS: [number, number] = [18, 74]
/** Above this the drawing is squeezed, so that the summit stays in sight. */
const SQUEEZE = 55
const squeeze = (v: number) => (v < SQUEEZE ? v : SQUEEZE + (VOLTS[1] - SQUEEZE) * (1 - Math.exp((SQUEEZE - v) / 22)))
const SIDE = 14
/** Where the words at the lower left end that say the switches may burst. */
const WARNING = SIDE + 76

export type Stops = Partial<Record<Leg, Setting>>
type Props = {
  /** Where the output ends up in each condition. The curve is that of `view`. */
  stops: Stops
  view: Leg
  /** The chip looks for the frequency, inside its range. */
  chip?: boolean
  /** Keeps to itself what the turns do to the hill, while that is the question. */
  secret?: boolean
  /** These are the stops of the last machine, and nothing runs. */
  idle?: boolean
}

/** Output voltage against frequency, and the three places on it that one design has to manage. */
export function Hill({ stops, view, chip, secret, idle }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const px = (f: number) => SIDE + (Math.log(f / HERTZ[0]) / Math.log(HERTZ[1] / HERTZ[0])) * (width - 2 * SIDE)
  const top = 26
  const floor = height - 17
  const py = (v: number) => floor - ((squeeze(Math.max(VOLTS[0], v)) - VOLTS[0]) / (VOLTS[1] - VOLTS[0])) * (floor - top)
  const shown = stops[view]!
  const { cr, lm, ratio, load, vbus } = shown
  const line = useMemo(() => outline({ cr, lm, ratio, load, vbus, f: 0 }), [cr, lm, ratio, load, vbus])
  // Only in an outage does the chip come near the summit.
  const danger = chip && !idle && view === 'outage'
  const edge = useMemo(() => (danger ? edgeOf({ cr, lm, ratio, load, vbus }) : 0), [danger, cr, lm, ratio, load, vbus])
  const warns = danger && px(edge) > 90
  const path = line.map(([f, v], i) => `${i ? 'L' : 'M'}${px(f).toFixed(1)} ${py(v).toFixed(1)}`).join('')

  const mark = (leg: Leg) => {
    const s = stops[leg]
    if (!s) return null
    const volts = voltsAt(s)
    const good = volts >= LOW && volts <= HIGH
    const failing = leg === 'outage' && danger && s.f < edge
    const [x, y] = [px(s.f), py(volts)]
    // The normal day is named above its point and the other two below, where they never meet.
    const up = leg === 'day' || y + 24 > floor
    // At the end of the range the night can sit right above the day, so its name steps aside.
    const aside = leg === 'day' && stops.night && Math.abs(px(stops.night.f) - x) < 24 ? 26 : 0
    const text = `${NAMES[leg]}${good && chip ? '' : ` ${volts.toFixed(1)} V`}`
    const half = text.length > 2 ? 40 : 15
    // Its name must not cover that warning.
    const warned = leg === 'outage' && !up && warns && y + 23 > floor - 22
    return (
      <g key={leg} className={`llc-mark ${idle ? 'is-old' : failing || !good ? 'is-bad' : leg === view ? 'is-good' : 'is-other'}`}>
        <circle cx={x} cy={y} r={leg === view ? 7 : 5.5} />
        <text x={Math.max(half + 4, Math.min(width - half - 4, warned ? Math.max(x, WARNING + half) : x - aside))} y={up ? y - 13 : y + 23} textAnchor="middle">{text}</text>
      </g>
    )
  }

  const legs = (Object.keys(NAMES) as Leg[]).filter((leg) => stops[leg])
  const summary = `${idle ? '上一台：' : ''}${legs.map((leg) => `${NAMES[leg]} ${(stops[leg]!.f / 1e3).toFixed(0)} 千赫，输出 ${voltsAt(stops[leg]!).toFixed(1)} 伏`).join('；')}`
  return (
    <div ref={ref} className="g-panel llc-hill">
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={summary}>
          <clipPath id="llc-under"><path d={`${path}V${floor}H${px(HERTZ[0])}Z`} /></clipPath>
          {idle ? null : <path className="llc-ground" d={`${path}V${floor}H${px(HERTZ[0])}Z`} />}
          {danger ? (
            <g clipPath="url(#llc-under)">
              <rect className="llc-close" x="0" width={Math.max(0, px(CLEAR * edge))} y="0" height={height} />
              <rect className="llc-danger" x="0" width={Math.max(0, px(edge))} y="0" height={height} />
            </g>
          ) : null}
          <rect className="g-band is-goal" x={SIDE} width={width - 2 * SIDE} y={py(HIGH)} height={py(LOW) - py(HIGH)} />
          <path className="pw-natural" d={`M${px(NATURAL)} ${top}V${floor}`} />
          <path className={`llc-curve${idle ? ' is-old' : ''}`} d={path} />
          {chip ? (
            <>
              <rect className="llc-out" x={SIDE} width={Math.max(0, px(CHIP.fMin) - SIDE)} y={top - 4} height={floor - top + 4} />
              <rect className="llc-out" x={px(CHIP.fMax)} width={width - SIDE - px(CHIP.fMax)} y={top - 4} height={floor - top + 4} />
              <path className="llc-fence" d={`M${px(CHIP.fMin)} ${top - 4}V${floor}M${px(CHIP.fMax)} ${top - 4}V${floor}`} />
            </>
          ) : null}
          <path className="llc-floor" d={`M${SIDE} ${floor}H${width - SIDE}`} />
          {[CHIP.fMin, CHIP.fMax].map((f) => (
            <text key={f} className="s-text" x={px(f)} y={height - 4} textAnchor="middle">{f / 1e3}</text>
          ))}
          <text className="s-text" x={px(NATURAL)} y={height - 4} textAnchor="middle">谐振 {(NATURAL / 1e3).toFixed(0)}</text>
          <text className="s-text" x={width - SIDE} y={height - 4} textAnchor="end">kHz</text>
          <text className="s-text is-limit" x={width - SIDE} y={16} textAnchor="end">本例 {LOW}～{HIGH} V</text>
          {warns ? <text className="llc-warn" x={SIDE + 6} y={floor - 8}>可能炸管子</text> : null}
          {legs.filter((leg) => leg !== view).map(mark)}
          {mark(view)}
        </svg>
      ) : null}
      <p className="s-title">
        <b className="s-no">3</b>
        {chip ? '三个时候，芯片停在哪里' : secret ? '频率和输出' : '圈数越少，整座山越高'}
      </p>
    </div>
  )
}

const POINTS = 120
/** The curve in volts, over the width of the drawing. */
function outline(s: Setting): [number, number][] {
  const curve = curveOf(s)
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const f = HERTZ[0] * (HERTZ[1] / HERTZ[0]) ** (i / POINTS)
    return [f, (readCurve(curve, f).gain * s.vbus) / s.ratio!]
  })
}
