import type { Point } from './lanes'
import './theory.css'

const widthOf = (text: string) => [...text].reduce((sum, c) => sum + (c > '\u2fff' ? 13 : c === ' ' ? 4 : 8), 0) + 12

/** A symbol of the formula, on the part of a drawing or waveform it stands for. `now` is the one being explained. */
export const Tag = ({ at: [x, y], text, now }: { at: Point; text: string; now?: boolean }) => {
  const width = widthOf(text)
  return (
    <g className={`t-tag${now ? ' is-now' : ''}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <rect x={-width / 2} y="-10" width={width} height="20" rx="7" />
      <text y="4.8" textAnchor="middle">{text}</text>
    </g>
  )
}

/** A dimension line with its two ends, across or upright. */
export const Span = ({ from: [x1, y1], to: [x2, y2] }: { from: Point; to: Point }) => {
  const end = x1 === x2 ? 'm-5 0h10' : 'm0 -5v10'
  return <path className="t-span" d={`M${x1} ${y1}L${x2} ${y2}M${x1} ${y1}${end}M${x2} ${y2}${end}`} />
}
