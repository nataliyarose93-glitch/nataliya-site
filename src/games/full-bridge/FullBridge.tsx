import type { ReactNode } from 'react'
import { Face, type Mood } from '../how-smps-works/art'
import { board, dotWidth, lengthOf, type Arm, type BodyName, type Half, type Leg, type Options, type Place, type SwitchName } from './board'
import './full-bridge.css'

/** `opening` still conducts although it has been told to open. */
export type SwitchState = 'on' | 'opening' | 'off'
/** `a` and `b` are the two directions of push, `idle` is neither. */
export type Push = 'a' | 'b' | 'idle'

type Props = Options & {
  switches: Record<SwitchName, SwitchState>
  push: Push
  /** The arms the primary current takes, if there is any, and the legs in which it takes the diode. */
  primary?: { left: Arm; right: Arm; reverse?: boolean; diodes?: Leg[] }
  /** The halves of the secondary that carry the coil current. */
  secondary?: Half[]
  /**
   * Into the primary, `magnet` of it through the magnetising coil where that is drawn, in the load, and what the coil has above (+) or below (−) the load's. The capacitor takes
   * what is too much and returns it, so the load's current stays the same.
   */
  amps: { primary: number; load: number; spare: number; magnet?: number }
  /** Legs that connect bus to bus. */
  short?: Leg[]
  /** Moves the dots along, in dot spacings. */
  charge: number
  bus: number
  /** Turns drawn on the primary for one on each half of the secondary. */
  turns: number
  volts?: number
  mood: Mood
  load?: 'lamp' | 'mast'
  /** Numbers of the waveforms that belong to the switches, the transformer and the rectifiers. */
  numbered?: boolean
  /** Name of the coil behind the rectifier, where another one needs telling apart. */
  coilName?: string
  room?: number
  /** Drawn on top, for example a resonant tank in the `room`. */
  children?: ReactNode
  label: string
}

const GAP = 16
/** Amps that are not worth a dot. */
const FAINT = 0.15
const NAMES: Record<SwitchName, string> = { s1: '左上', s2: '左下', s3: '右上', s4: '右下' }
const PAIR: Record<SwitchName, 'a' | 'b'> = { s1: 'a', s4: 'a', s2: 'b', s3: 'b' }

const HOP = 7
/** A path, with a small arc wherever a level piece of it passes over an upright wire. */
const lineOver = (hops: Place[]) => (points: Place[]) =>
  points
    .map(([x, y], i) => {
      if (!i) return `M${x} ${y}`
      const [from, level] = points[i - 1]
      const way = Math.sign(x - from)
      const arcs = level !== y ? [] : hops.filter(([hx, hy]) => hy === y && (hx - from) * (hx - x) < 0).sort((p, q) => way * (p[0] - q[0]))
      return `${arcs.map(([hx]) => `H${hx - way * HOP}a${HOP} ${HOP} 0 0 ${way > 0 ? 1 : 0} ${2 * way * HOP} 0`).join('')}L${x} ${y}`
    })
    .join('')
const middle = ([[ax, ay], [bx, by]]: [Place, Place]): Place => [(ax + bx) / 2, (ay + by) / 2]

/** Half circles down from `from` to `to`, bulging to one side. With `halves` the last one can be half a turn. */
export const winding = ([[x, from], [, to]]: [Place, Place], turns: number, side: 1 | -1, halves = false) => {
  const n = Math.max(1, halves ? Math.floor(turns) : Math.round(turns))
  const half = halves && turns % 1 >= 0.5
  const r = (to - from) / (half ? n + 0.5 : n) / 2
  const loop = (up: number) => `a${Math.min(11, Math.max(r, 7))} ${up} 0 0 ${side > 0 ? 1 : 0} 0 ${2 * up}`
  return `M${x} ${from}${loop(r).repeat(n)}${half ? loop(r / 2) : ''}`
}

export const No = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g className="fb-no" transform={`translate(${x} ${y})`}>
    <circle r="9" />
    <text y="4.6" textAnchor="middle">{n}</text>
  </g>
)

/**
 * A full bridge with a transformer, a centre-tapped rectifier and its filter, showing where the current is
 * at this moment. It has no timing of its own. Left out: body diodes, leakage, snubbers, gate drives, and the diodes inside the switches
 * unless `bodies` is set.
 */
export function FullBridge({
  switches, push, primary, secondary = [], amps, short = [], charge, bus, turns, volts, mood, load = 'lamp', numbered, room = 0, bodies, outputCoil = true, magnet = false, coilName = '线圈', children, label,
}: Props) {
  const b = board(room, { bodies, outputCoil, magnet })
  const { pins } = b
  const line = lineOver(b.hops)
  const moved = (charge % 1) * GAP
  /** Where the primary current goes when the magnetising coil is drawn, counted downwards. Too little is left out. */
  const own = amps.magnet ?? 0
  const split = ([{ branch: 'magnet', amps: own }, { branch: 'winding', amps: amps.primary - own }] as const).filter((x) => Math.abs(x.amps) >= FAINT)
  const flow = (path: Place[], width: number, end = 0) => (
    <>
      <path className="fb-lit" d={line(path)} />
      <path className="fb-flow" d={line(path)} strokeWidth={width} strokeDashoffset={end - moved} />
    </>
  )
  const openArm = (leg: Leg): Arm | undefined => {
    const [upper, lower] = leg === 'left' ? [switches.s1, switches.s2] : [switches.s3, switches.s4]
    return !bodies ? undefined : upper === 'off' ? 'upper' : lower === 'off' ? 'lower' : undefined
  }
  const [px, top] = pins.primary[0]
  const low = pins.primary[1][1]
  const [sx, tap] = pins.upperHalf[1]
  const [lx, ly] = middle(pins.load)
  const dots: Place[] = [[px - 9, top + 5], [sx + 11, top + 6], [sx + 11, tap + 7]]

  return (
    <svg className={`fb is-${push}`} viewBox={`0 0 ${b.width} ${b.height}`} role="img" aria-label={label}>
      <path className="fb-wire" d={b.wires.map(line).join('')} />
      {short.map((leg) => (
        <g key={leg} className="fb-short">{flow(b.shortLoop(leg, openArm(leg)), 9)}</g>
      ))}
      {primary && !magnet ? flow(b.primaryLoop(primary.left, primary.right, primary.reverse, primary.diodes), dotWidth(amps.primary)) : null}
      {primary && magnet ? (
        <>
          {flow(b.outerPath(primary.left, primary.right, primary.reverse, primary.diodes), dotWidth(amps.primary))}
          {split.map(({ branch, amps: part }) => (
            <g key={branch}>{flow(part > 0 ? b.branches[branch] : [...b.branches[branch]].reverse(), dotWidth(part))}</g>
          ))}
        </>
      ) : null}
      {secondary.map((half) => (
        <g key={half}>{flow(b.halfPath(half), dotWidth((amps.load + amps.spare) / secondary.length), lengthOf(b.halfPath(half)) % GAP)}</g>
      ))}
      {secondary.length || (!outputCoil && amps.load) ? (
        <>
          {secondary.length ? flow(b.outputFlows.coil, dotWidth(amps.load + amps.spare)) : null}
          {secondary.length ? flow(b.outputFlows.back, dotWidth(amps.load + amps.spare), lengthOf(b.outputFlows.back) % GAP) : null}
          {flow(b.outputFlows.load, dotWidth(amps.load))}
          <path className="fb-flow" d={line(b.outputFlows.capacitor)} strokeWidth={dotWidth(amps.spare)} strokeDashoffset={-Math.sign(amps.spare) * moved} />
        </>
      ) : null}

      {b.joints.map(([x, y]) => (
        <circle key={`${x} ${y}`} className="fb-joint" cx={x} cy={y} r="4.5" />
      ))}

      <g className="fb-part">
        <rect x={pins.bus[0][0] - 17} y={pins.bus[0][1]} width="34" height="58" rx="6" />
        <path d={`M${pins.capacitor[0][0] - 13} ${pins.capacitor[0][1]}h26m-26 14h26`} strokeWidth="5" />
      </g>
      <text className="fb-text" x={pins.bus[0][0]} y={pins.bus[0][1] + 18} textAnchor="middle">＋</text>
      <text className="fb-text" x={pins.bus[0][0]} y={pins.bus[1][1] - 7} textAnchor="middle">−</text>
      <g className="fb-hv">
        <rect x="2" y="1" width="86" height="20" rx="6" />
        <text x="45" y="16" textAnchor="middle">母线 {bus} V</text>
      </g>

      {(Object.keys(NAMES) as SwitchName[]).map((name) => {
        const state = switches[name]
        const [x, y] = middle(pins[name])
        const left = name === 's1' || name === 's2'
        // Levers open into the space between the legs, away from the names.
        const side = left ? 1 : -1
        return (
          <g key={name}>
            <g className={`fb-switch is-${state} is-${PAIR[name]}`} transform={`translate(${x} ${y})`}>
              <rect className="fb-back" x="-7" y="-22" width="14" height="44" />
              <path d={state === 'on' ? 'M0 -22V22' : state === 'opening' ? `M0 -22V-10M0 22V11L${side * 4} -9` : `M0 -22V-10M0 22V11L${side * 15} -8`} />
              <circle cy="-10" r="3.5" />
              <circle cy="11" r="3.5" />
            </g>
            <text className={`fb-text is-${PAIR[name]}`} x={x - side * 9} y={y + 5} textAnchor={left ? 'end' : 'start'}>
              {NAMES[name]}
            </text>
          </g>
        )
      })}

      <path className="fb-back is-coil" d={line(pins.primary)} />
      <path className="fb-back is-coil" d={line([pins.upperHalf[0], pins.lowerHalf[1]])} />
      <path className={`fb-coil${(magnet ? split.some((x) => x.branch === 'winding') : primary) ? ' is-live' : ''}`} d={winding(pins.primary, turns, 1, magnet)} />
      {pins.magnet ? (
        <>
          <rect className="fb-inside" x={pins.magnet[0][0] - 9} width={sx - pins.magnet[0][0] + 21} y="36" height="155" rx="8" />
          <path className="fb-back is-coil" d={line(pins.magnet)} />
          <path className={`fb-coil${split.some((x) => x.branch === 'magnet') ? ' is-live' : ''}`} d={winding(pins.magnet, 6, 1)} />
          <text className="fb-text" x={pins.magnet[0][0] + 6} y="50" textAnchor="middle">励磁</text>
        </>
      ) : null}
      <path className={`fb-coil${secondary.includes('upper') ? ' is-live' : ''}`} d={winding(pins.upperHalf, 1, -1)} />
      <path className={`fb-coil${secondary.includes('lower') ? ' is-live' : ''}`} d={winding(pins.lowerHalf, 1, -1)} />
      <path className="fb-core" d={`M${b.core - 2} ${top - 4}V${low + 4}M${b.core + 3} ${top - 4}V${low + 4}`} />
      {dots.map(([x, y]) => (
        <circle key={`${x} ${y}`} className="fb-dot" cx={x} cy={y} r="3" />
      ))}
      <text className="fb-text" x={b.core + (numbered ? 11 : 0)} y="50" textAnchor="middle">变压器</text>
      <text className="fb-text is-soft" x={b.core} y="186" textAnchor="middle">隔离</text>
      {push === 'idle' ? null : (
        <g className={`fb-sign is-${push}`}>
          <text x={px - 10} y={top + 28} textAnchor="middle">{push === 'a' ? '＋' : '−'}</text>
          <text x={px - 10} y={low - 14} textAnchor="middle">{push === 'a' ? '−' : '＋'}</text>
        </g>
      )}

      {[pins.upperDiode, pins.lowerDiode].map(([[x, y], [end]]) => (
        <path key={y} className="fb-diode" d={`M${x + 2} ${y - 9}L${end - 3} ${y}L${x + 2} ${y + 9}zM${end - 2} ${y - 10}v20`} />
      ))}
      {(['d1', 'd2', 'd3', 'd4'] satisfies BodyName[]).map((name) => {
        const pin = pins[name]
        if (!pin) return null
        const [[dx, low], [, high]] = pin
        return <path key={name} className="fb-diode is-body" d={`M${dx - 7} ${low - 2}L${dx} ${high + 3}L${dx + 7} ${low - 2}zM${dx - 8} ${high + 2}h16`} />
      })}
      {pins.coil ? (
        <>
          <path className="fb-back is-coil" d={line(pins.coil)} />
          <path className="fb-coil" d={`M${pins.coil[0].join(' ')}${'a4.5 9 0 0 1 9 0'.repeat(4)}`} />
          <text className="fb-text" x={pins.coil[0][0] + (coilName.length > 2 ? 28 : 22)} y="50" textAnchor="middle">{coilName}</text>
        </>
      ) : null}
      <text className="fb-text" x={pins.capacitor[0][0] - 4} y={pins.capacitor[0][1] + 34} textAnchor="end">电容</text>

      <g className={`fb-load${volts ? ' is-lit' : ''}`} transform={`translate(${lx} ${ly})`}>
        {load === 'mast' ? <path className="fb-waves" d="M-9 -27a13 13 0 0 1 18 0M-15 -33a21 21 0 0 1 30 0" /> : null}
        {load === 'mast' ? <rect x="-20" y="-20" width="40" height="40" rx="8" /> : <circle r="20" />}
        <g transform="scale(0.62)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
      {volts ? (
        <text className="fb-volts" x={b.width - 2} y={coilName.length > 2 ? 24 : 42} textAnchor="end">{volts.toFixed(1)} V</text>
      ) : null}
      {short.length ? (
        <path className="fb-bang" transform={`translate(${(pins.s1[0][0] + pins.s3[0][0]) / 2} 113)`} d="M0 -34l8 18 18 -11 -7 20 21 7 -21 7 7 20 -18 -11 -8 18 -8 -18 -18 11 7 -20 -21 -7 21 -7 -7 -20 18 11z" />
      ) : null}
      {numbered ? (
        <>
          <No x={122} y={62} n={1} />
          <No x={b.core - 25} y={45} n={2} />
          <No x={pins.upperDiode[1][0] + 19} y={86} n={3} />
        </>
      ) : null}
      {children}
    </svg>
  )
}
