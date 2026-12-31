import { useMemo } from 'react'
import { useSize } from '../kit/hooks'
import { FOOT, layout, scale, type Lane } from '../kit/lanes'
import { curve, SAFE_FILL, type Rig, type View } from './level'

const FROM = -0.2
const TO = 1.35
const SIDE = 10
/** The steep end of the curve leaves the picture. */
const TALLEST = 40

type Props = {
  rig: Rig
  view: View
  /** The waveform beside it. Both have one scale for the current. */
  lane: Lane
  /** The core at this moment. */
  now?: { amps: number; fill: number; on: boolean }
  /** For comparison. */
  ghost?: Rig
  limit?: number
  title: string
  faded?: boolean
}

/** How much current it takes to fill the core so far, and the stretch the coil runs to and fro on. */
export function Curve({ rig, view, lane, now, ghost, limit, title, faded }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const [row] = layout([lane], height)
  const y = scale(row)
  const px = (fill: number) => SIDE + ((Math.max(FROM, Math.min(TO, fill)) - FROM) / (TO - FROM)) * (width - 2 * SIDE)
  const py = (amps: number) => Math.max(row.from - TALLEST, Math.min(row.to, y(amps)))
  const path = (points: [number, number][]) => points.map(([f, a], i) => `${i ? 'L' : 'M'}${px(f).toFixed(1)} ${py(a).toFixed(1)}`).join('')

  const { turns, gap } = rig
  const whole = useMemo(() => curve({ turns, gap }, FROM, TO), [turns, gap])
  const [low, top] = [view.least, view.fill]
  const run = useMemo(() => curve({ turns, gap }, low, Math.min(top, SAFE_FILL)), [turns, gap, low, top])
  const over = useMemo(() => (top > SAFE_FILL ? curve({ turns, gap }, Math.max(low, SAFE_FILL), top) : []), [turns, gap, low, top])
  const before = useMemo(() => (ghost ? curve(ghost, FROM, TO) : []), [ghost])
  const safe = px(SAFE_FILL)

  return (
    <div ref={ref} className={`g-panel winch-curve${faded ? ' is-faded' : ''}`} role="img" aria-label={`磁芯的曲线：最满 ${Math.round(top * 100)}%，要 ${view.peak.toFixed(2)} 安`}>
      {width > 0 ? (
        <>
          <svg width={width} height={height} aria-hidden="true">
            <clipPath id="winch-curve">
              <rect x="0" width={width} y={row.from} height={row.to - row.from} />
            </clipPath>
            <g clipPath="url(#winch-curve)">
              {limit === undefined ? null : <rect className="g-band is-goal" x="0" width={safe} y={y(limit)} height={row.to - y(limit)} />}
              <rect className="winch-full" x={px(1)} width={width - px(1)} y={row.from} height={row.to - row.from} />
              <path className="winch-axis" d={`M0 ${y(0)}H${width}M${px(0)} ${row.from}V${row.to}`} />
              {before.length ? <path className="winch-old" d={path(before)} /> : null}
              <path className="winch-bend" d={path(whole)} />
              {low < SAFE_FILL ? <path className="winch-run" d={path(run)} /> : null}
              {over.length ? <path className="winch-run is-over" d={path(over)} /> : null}
              {limit === undefined ? null : <path className="winch-safe" d={`M${safe} ${row.from}V${row.to}`} />}
            </g>
            {now ? (
              <g className={`s-head${now.on ? '' : ' is-off'}`}>
                <path className="winch-level" d={`M${px(now.fill)} ${Math.max(row.from + 4, py(now.amps))}H${width}`} />
                <circle cx={px(now.fill)} cy={Math.max(row.from + 4, py(now.amps))} r="6.5" />
              </g>
            ) : null}
            <text className="s-text" x={px(0)} y={height - FOOT + 13} textAnchor="middle">空</text>
            <text className="s-text" x={(px(1) + width) / 2} y={height - FOOT + 13} textAnchor="middle">满</text>
            {limit === undefined ? null : (
              <>
                <text className="s-text is-limit" x={safe - 5} y={row.to - 6} textAnchor="end">本例最多</text>
                <text className="s-text is-limit" x={safe} y={height - FOOT + 13} textAnchor="middle">{SAFE_FILL * 100}%</text>
              </>
            )}
          </svg>
          <p className="s-title winch-title">
            <b className="s-no">3</b>
            {title}
          </p>
        </>
      ) : null}
    </div>
  )
}
