import { useSize } from '../kit/hooks'
import type { Look } from './physics'

const SIDE = 12
const HEAD = 24

type Props = {
  look: Look
  /** Highest current of the axis, A. */
  roof: number
  limit?: number
  /** For comparison. */
  ghost?: Look
  title: string
  faded?: boolean
}

/** Half a mains cycle of coil current. A thousand switching cycles are too many to see, so they make a band. */
export function Half({ look, roof, limit, ghost, title, faded }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const base = height - 5
  const x = (t: number) => SIDE + t * (width - 2 * SIDE)
  const y = (a: number) => Math.max(HEAD, base - (a / roof) * (base - HEAD))
  const edge = ({ band }: Look, high: boolean) => band.map(([t, low, top]): [number, number] => [t, high ? top : low])
  const path = (points: [number, number][]) => points.map(([t, a], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(a).toFixed(1)}`).join('')
  const sine = Array.from({ length: 61 }, (_, i): [number, number] => [i / 60, look.worst.mean * Math.sin((Math.PI * i) / 60) / Math.sin(Math.PI * look.at)])
  const at = x(look.at)
  const over = limit !== undefined && look.peak > limit
  return (
    <div ref={ref} className={`g-panel choke-half${faded ? ' is-faded' : ''}`} role="img" aria-label={`${title}：最高 ${look.peak.toFixed(1)} 安${limit ? `，本例的管子最多 ${limit} 安` : ''}`}>
      {width > 0 ? (
        <svg width={width} height={height} aria-hidden="true">
          {limit === undefined ? null : <rect className="g-band is-goal" x={SIDE} width={width - 2 * SIDE} y={y(limit)} height={base - y(limit)} />}
          <path className="choke-lens" d={`M${at - 5} ${HEAD}H${at + 5}V${base}L${width} ${height}H0L${at - 5} ${base}Z`} />
          <path className={`choke-band${over ? ' is-over' : ''}`} d={`${path(edge(look, true))}${path(edge(look, false).reverse()).replace('M', 'L')}Z`} />
          <path className="choke-mean" d={path(sine)} />
          {ghost ? <path className="choke-old" d={path(edge(ghost, true)) + path(edge(ghost, false))} /> : null}
          <path className="pfc-base" d={`M0 ${base}H${width}`} />
          <text className="s-text" x={SIDE + 2} y={base - 6}>0</text>
          <text className="s-text" x={width - SIDE - 2} y={base - 6} textAnchor="end">10 ms</text>
          {limit === undefined ? null : <text className="s-text is-limit" x={SIDE + 3} y={y(limit) + 14}>本例最多 {limit} A</text>}
        </svg>
      ) : null}
      <p className="s-title choke-title">
        <b className="s-no">2</b>
        {title}
        <span>
          <em className={over ? 'is-bad' : undefined}>最高 {look.peak > 99 ? '>99' : look.peak.toFixed(1)} A</em>
        </span>
      </p>
    </div>
  )
}
