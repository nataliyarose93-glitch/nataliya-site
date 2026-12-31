import type { ReactNode } from 'react'
import './drawing.css'

/** Pieces of a circuit drawing. Positions come from the level's `board.ts`, which a test checks against the netlist. */
export type Point = [number, number]
export const line = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')

export const Wires = ({ wires, joints }: { wires: Point[][]; joints: Point[] }) => (
  <>
    <path className="d-wire" d={wires.map(line).join('')} />
    {joints.map(([x, y]) => (
      <circle key={`${x} ${y}`} className="d-joint" cx={x} cy={y} r="4.5" />
    ))}
  </>
)

/** Dots along a path. They run the way the path is written; `moved` is in dot spacings, `wide` in pixels. */
export const Flow = ({ path, moved, wide }: { path: Point[]; moved: number; wide: number }) => (
  <path className="d-flow" d={line(path)} strokeWidth={wide} strokeDashoffset={-(moved % 1) * 16} />
)

export const Lit = ({ path }: { path: Point[] }) => <path className="d-lit" d={line(path)} />

/** The number that ties a part to its waveform. */
export const No = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g className="d-no" transform={`translate(${x} ${y})`}>
    <circle r="8.5" />
    <text y="4.3" textAnchor="middle">{n}</text>
  </g>
)

/** A switch from `x - half` to `x + half`. */
export const Switch = ({ x, y, half, closed }: { x: number; y: number; half: number; closed: boolean }) => (
  <g className={`d-switch${closed ? ' is-closed' : ''}`} transform={`translate(${x} ${y})`}>
    <rect x="-15" y="-4" width="30" height="8" />
    <path d={closed ? `M${-half} 0H${half}` : `M${-half} 0H-16L11 -19M16 0H${half}`} />
    <circle cx="-16" r="4" />
    <circle cx="16" r="4" />
  </g>
)

export const Battery = ({ x, y, volts }: { x: number; y: number; volts: string }) => (
  <g className="d-part">
    <rect x={x - 17} y={y - 27} width="34" height="54" rx="6" />
    <text className="d-text" x={x} y={y - 9} textAnchor="middle">＋</text>
    <text className="d-text" x={x} y={y + 20} textAnchor="middle">−</text>
    <text className="d-text" x={x - 17} y={y - 68}>{volts}</text>
  </g>
)

/** One line that says what happens now, over the drawing. */
export function Bench({ state, tone, action, children }: { state: string; tone?: 'on' | 'off'; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="g-panel d-bench">
      <p className={`d-state${tone ? ` is-${tone}` : ''}`}>
        <span>{state}</span>
        {action}
      </p>
      {children}
    </div>
  )
}

export const Pause = ({ paused, onClick }: { paused: boolean; onClick: () => void }) => (
  <button type="button" className="s-pause" aria-label={paused ? '继续放' : '停住'} onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paused ? 'M7 4l13 8 -13 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z'} />
    </svg>
  </button>
)
