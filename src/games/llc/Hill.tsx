import { useMemo } from 'react'
import { useSize } from '../kit/hooks'
import { curveOf, type Setting } from './cycle'
import { readCurve, TURNS } from './physics'
import { CLEAR, edgeOf, HERTZ, HIGH, LOW, voltsAt } from './tasks'

const VOLTS: [number, number] = [18, 74]
/** Above this the drawing is squeezed, so that the summit stays in sight. */
const SQUEEZE = 55
const squeeze = (v: number) => (v < SQUEEZE ? v : SQUEEZE + (VOLTS[1] - SQUEEZE) * (1 - Math.exp((SQUEEZE - v) / 22)))
const SIDE = 14
const TICKS = [50, 70, 100, 150]

export type Point = { setting: Setting; name?: string }
type Props = {
  main: Point
  /** Another condition the same tank has to cope with. */
  other?: Point
  /** The one solved before, for comparison. */
  old?: Point
  /** The frequencies the chip can reach. */
  chip?: { fMin: number; fMax: number }
  limits?: boolean
  /** Says where it is dangerous. Left out while that is still the question. */
  danger?: boolean
  /** Nothing runs, so there is no point on a curve, only `old`. */
  idle?: boolean
}

/** Output voltage against frequency. To the left of the summit the switches fail. */
export function Hill({ main, other, old, chip, limits, danger, idle }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const px = (f: number) => SIDE + (Math.log(f / HERTZ[0]) / Math.log(HERTZ[1] / HERTZ[0])) * (width - 2 * SIDE)
  const top = 26
  const floor = height - 17
  const py = (v: number) => floor - ((squeeze(Math.max(VOLTS[0], v)) - VOLTS[0]) / (VOLTS[1] - VOLTS[0])) * (floor - top)
  const line = ({ setting: s }: Point) => outline(s).map(([f, v], i) => `${i ? 'L' : 'M'}${px(f).toFixed(1)} ${py(v).toFixed(1)}`).join('')
  const shown = idle && old ? old : main
  const { cr, load, vbus } = shown.setting
  const edge = useMemo(() => edgeOf({ cr, load, vbus }), [cr, load, vbus])
  const volts = voltsAt(main.setting)
  const good = volts >= LOW && volts <= HIGH
  const bad = main.setting.f < edge
  const high = other && voltsAt(other.setting) > HIGH

  const mark = ({ setting: s, name }: Point, tone: string, value?: string) => {
    const x = px(s.f)
    const y = py(voltsAt(s))
    const label = [name, value].filter(Boolean).join(' ')
    // A named point has its name in the middle: the main one below, where its curve leaves room, the other above.
    // Right at the bottom there is no room below, so it goes beside the point, clear of the words at the left edge.
    const at = name && !idle && y + 22 > floor && s !== other?.setting ? { x: Math.max(x + 12, SIDE + 68), y: y - 7, textAnchor: 'start' as const }
      : name && !idle ? { x: Math.max(40, Math.min(width - 42, x)), y: s === other?.setting ? y - 13 : y + 22, textAnchor: 'middle' as const }
      : x > width - 90 ? { x: x - 12, y: y - 8, textAnchor: 'end' as const }
      : { x: x + 12, y: y - 8 < top ? y + 14 : y - 8, textAnchor: 'start' as const }
    return (
      <g className={`llc-mark ${tone}`}>
        <circle cx={x} cy={y} r="7" />
        <text {...at}>{label}</text>
      </g>
    )
  }

  const summary = idle ? '频率和输出，新的要启动才看得到' : `频率 ${(main.setting.f / 1e3).toFixed(0)} 千赫，输出 ${volts.toFixed(1)} 伏`
  return (
    <div ref={ref} className="g-panel llc-hill">
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={summary}>
          <clipPath id="llc-under"><path d={`${line(shown)}V${floor}H${px(HERTZ[0])}Z`} /></clipPath>
          {idle ? null : <path className="llc-ground" d={`${line(main)}V${floor}H${px(HERTZ[0])}Z`} />}
          {danger && !idle ? (
            <g clipPath="url(#llc-under)">
              {chip ? <rect className="llc-close" x="0" width={Math.max(0, px(CLEAR * edge))} y="0" height={height} /> : null}
              <rect className="llc-danger" x="0" width={Math.max(0, px(edge))} y="0" height={height} />
            </g>
          ) : null}
          <rect className="g-band is-goal" x={SIDE} width={width - 2 * SIDE} y={py(HIGH)} height={py(LOW) - py(HIGH)} />
          {other ? <path className="llc-curve is-other" d={line(other)} /> : null}
          {old ? <path className="llc-curve is-old" d={line(old)} /> : null}
          {idle ? null : <path className="llc-curve" d={line(main)} />}
          {chip ? (
            <>
              <rect className="llc-out" x={SIDE} width={Math.max(0, px(chip.fMin) - SIDE)} y={top - 4} height={floor - top + 4} />
              <rect className="llc-out" x={px(chip.fMax)} width={width - SIDE - px(chip.fMax)} y={top - 4} height={floor - top + 4} />
              <path className="llc-fence" d={`M${px(chip.fMin)} ${top - 4}V${floor}M${px(chip.fMax)} ${top - 4}V${floor}`} />
            </>
          ) : null}
          <path className="llc-floor" d={`M${SIDE} ${floor}H${width - SIDE}`} />
          {(chip ? [chip.fMin / 1e3, chip.fMax / 1e3] : TICKS).map((k) => (
            <text key={k} className="s-text" x={px(k * 1e3)} y={height - 4} textAnchor="middle">{k}</text>
          ))}
          <text className="s-text" x={width - SIDE} y={height - 4} textAnchor="end">kHz</text>
          <text className="s-text is-limit" x={limits ? width - SIDE : SIDE + 6} y={limits ? 16 : py(LOW) + 13} textAnchor={limits ? 'end' : 'start'}>
            {limits ? `本例 ${LOW}～${HIGH} V` : '要 48 V 左右'}
          </text>
          {danger && !idle && px(edge) > 78 ? <text className="llc-warn" x={SIDE + 6} y={floor - 8}>会炸管子</text> : null}
          {idle && old ? mark(old, 'is-old', `${voltsAt(old.setting).toFixed(1)} V`) : null}
          {other && !idle ? mark(other, high ? 'is-bad' : 'is-other', high ? `${voltsAt(other.setting).toFixed(1)} V` : undefined) : null}
          {idle ? null : mark(main, bad && danger ? 'is-bad' : good ? 'is-good' : '', main.name && good ? undefined : `${volts.toFixed(1)} V`)}
        </svg>
      ) : null}
      <p className="s-title">
        <b className="s-no">3</b>
        {chip ? '两条竖线之间，芯片才能调' : '频率越低，输出越高，直到山顶'}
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
    return [f, (readCurve(curve, f).gain * s.vbus) / TURNS]
  })
}
