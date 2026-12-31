import type { ReactNode } from 'react'
import { line, type Point } from './board'
import './parts.css'

/*
 * Symbols for circuits drawn from a `board.ts`. The board says where the pins and wires are and is tested
 * against the netlist; these only draw. `on` and `off` are the two states of the switch, in the colours the
 * waveforms have too.
 */

type CircuitProps = { width: number; height: number; top?: number; state?: 'on' | 'off'; label: string; children: ReactNode }
export const CircuitArt = ({ width, height, top = 0, state, label, children }: CircuitProps) => (
  <svg className={`c-circuit${state ? ` is-${state}` : ''}`} viewBox={`0 ${top} ${width} ${height - top}`} role="img" aria-label={label}>
    {children}
  </svg>
)

export const Wires = ({ wires }: { wires: Point[][] }) => <path className="c-wire" d={wires.map(line).join('')} />

export const Joints = ({ at }: { at: Point[] }) =>
  at.map(([x, y]) => <circle key={`${x} ${y}`} className="c-joint" cx={x} cy={y} r="4.5" />)

/** Lights up the whole way round. Put `Flow` on top of it. */
export const Lit = ({ path }: { path: Point[] }) => <path className="c-lit" d={line(path)} />

/** Moving dots. `moved` is how far they have come, in dot spacings; a negative `amps` turns them round. */
export const Flow = ({ path, amps, width, moved }: { path: Point[]; amps: number; width: number; moved: number }) => (
  <path className="c-flow" d={line(path)} strokeWidth={width} strokeDashoffset={-Math.sign(amps) * (moved % 1) * 16} />
)

/** Number that ties a part to its waveform. */
export const No = ({ at: [x, y], n }: { at: Point; n: number }) => (
  <g className="c-no" transform={`translate(${x} ${y})`}>
    <circle r="8.5" />
    <text y="4.3" textAnchor="middle">{n}</text>
  </g>
)

/** Pins 30 to each side. `tone` is the colour it has while it conducts. */
export const Switch = ({ at, closed, tone, upright }: { at: Point; closed: boolean; tone: 'on' | 'off'; upright?: boolean }) => (
  <g className={`c-switch is-${tone}${closed ? ' is-closed' : ''}`} transform={`translate(${at.join(' ')})${upright ? ' rotate(90)' : ''}`}>
    <path d={closed ? 'M-30 0H30' : 'M-30 0H-13L10 -15M13 0H30'} />
    <circle cx="-13" cy="0" r="3.5" />
    <circle cx="13" cy="0" r="3.5" />
  </g>
)

export const Battery = ({ at: [x, y], height = 52 }: { at: Point; height?: number }) => (
  <>
    <rect className="c-part" x={x - 17} y={y - height / 2} width="34" height={height} rx="6" />
    <text className="c-text" x={x} y={y - height / 6} textAnchor="middle">＋</text>
    <text className="c-text" x={x} y={y + height / 6 + 11} textAnchor="middle">−</text>
  </>
)

/** Pins 7 above and below. */
export const Capacitor = ({ at: [x, y] }: { at: Point }) => <path className="c-part" d={`M${x - 15} ${y - 7}h30m-30 14h30`} strokeWidth="5" />

/** `size` 1 is 40 wide. */
export const Coil = ({ at: [x, y], size = 1 }: { at: Point; size?: number }) => (
  <>
    <rect className="c-gap" x={x - 20 * size} y={y - 3} width={40 * size} height="6" />
    <path className="c-coil" d={`M${x - 20 * size} ${y}${`c0 ${-19 * size} ${10 * size} ${-19 * size} ${10 * size} 0`.repeat(4)}`} />
  </>
)
