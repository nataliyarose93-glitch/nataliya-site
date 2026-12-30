import type { ReactNode } from 'react'
import { useSize } from './hooks'

export type Trace = {
  points: [number, number][]
  tone: 'main' | 'second' | 'third' | 'guide'
  /** Fills down to this value. */
  fillTo?: number
  dashed?: boolean
}
export type Band = { from: number; to: number; tone: 'goal' | 'warn' }
export type Mark = { at: number; text: string; tone?: Trace['tone'] }

type Props = {
  title: string
  /** Read out instead of the drawing. */
  summary: string
  x: [number, number]
  y: [number, number]
  bands?: Band[]
  traces: Trace[]
  /** Labels on the right edge, at a height in y units. */
  marks?: Mark[]
  /** Extra SVG in plot pixels. */
  children?: (px: (x: number) => number, py: (y: number) => number) => ReactNode
}

const PAD = { left: 10, right: 10, top: 28, bottom: 10 }

/** Live waveform. Values outside the y range are clipped, not rescaled, so sizes stay comparable. */
export function Plot({ title, summary, x, y, bands = [], traces, marks = [], children }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const px = (v: number) => PAD.left + ((v - x[0]) / (x[1] - x[0])) * (width - PAD.left - PAD.right)
  const py = (v: number) => height - PAD.bottom - ((v - y[0]) / (y[1] - y[0])) * (height - PAD.top - PAD.bottom)
  const line = (t: Trace) => t.points.map(([a, b], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)} ${py(b).toFixed(1)}`).join('')

  return (
    <div className="g-plot" ref={ref}>
      <span className="g-plot-title">{title}</span>
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label={summary}>
          <clipPath id={`clip-${title}`}>
            <rect x={PAD.left} y={PAD.top - 4} width={width - PAD.left - PAD.right} height={height - PAD.top - PAD.bottom + 8} />
          </clipPath>
          <g clipPath={`url(#clip-${title})`}>
            {bands.map((b) => (
              <rect
                key={b.tone + b.from}
                className={`g-band is-${b.tone}`}
                x={PAD.left}
                width={width - PAD.left - PAD.right}
                y={py(b.to)}
                height={Math.max(2, py(b.from) - py(b.to))}
              />
            ))}
            {traces.map((t, i) => (
              <g key={i} className={`g-trace is-${t.tone}${t.dashed ? ' is-dashed' : ''}`}>
                {t.fillTo !== undefined && t.points.length > 1 ? (
                  <path
                    className="g-fill"
                    d={`${line(t)}L${px(t.points[t.points.length - 1][0])} ${py(t.fillTo)}L${px(t.points[0][0])} ${py(t.fillTo)}Z`}
                  />
                ) : null}
                <path className="g-line" d={line(t)} />
              </g>
            ))}
            {children?.(px, py)}
          </g>
          {marks.map((m) => (
            <text key={m.text} className={`g-mark is-${m.tone ?? 'guide'}`} x={width - PAD.right - 4} y={py(m.at) - 6} textAnchor="end">
              {m.text}
            </text>
          ))}
        </svg>
      ) : null}
    </div>
  )
}
