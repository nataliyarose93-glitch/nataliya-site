import { Face, type Mood } from '../how-smps-works/art'
import { Battery, Flow, Lit, No, Switch, Wires } from '../kit/drawing'
import { AT, BOARD, FLOWS, JOINTS, LOOPS, PINS, WIRES, X } from './board'

type Props = {
  on: boolean
  /** Nothing has been switched on yet. */
  idle?: boolean
  volts: number
  /** Into the capacitor. Below zero it gives current back. */
  capacitorAmps: number
  amps: number
  /** Moves the dots along, in dot spacings. */
  moved: number
  farads: number
  /** The largest capacitor the box takes, once there is a limit. */
  box?: number
  mood: Mood
  label: string
}

export const micro = (f: number) => {
  const v = f * 1e6
  return String(v >= 1000 ? Math.round(v / 100) * 100 : v >= 100 ? Math.round(v / 10) * 10 : Math.round(v))
}

/** Half the width of the plates. A capacitor twice as large holds twice as much, so its floor area doubles. */
const half = (farads: number) => 5 + 0.42 * Math.sqrt(farads * 1e6)
const wide = (amps: number) => 3.2 + 14 * Math.abs(amps)

/** Supply, switch, resistor, and a capacitor in parallel with the computer. Geometry comes from `board.ts`. */
export function Circuit({ on, idle, volts, capacitorAmps, amps, moved, farads, box, mood, label }: Props) {
  const [x, y] = AT.capacitor
  const w = half(farads)
  const [above, below] = PINS.capacitor.map(([, y]) => y)
  const empty = !on && volts <= 0
  const tooBig = box !== undefined && farads > box
  return (
    <svg className={`d-circuit${on ? '' : ' is-off'}`} viewBox={`0 18 ${BOARD.width} ${BOARD.height - 18}`} role="group" aria-label={label}>
      {box ? (
        <g className={`cap-box${tooBig ? ' is-over' : ''}`}>
          <rect x={x - half(box) - 5} y={y - 27} width={2 * half(box) + 10} height="54" rx="8" />
          <text x={LIMIT} y={y + 2} textAnchor="end">本例的盒子</text>
          <text x={LIMIT} y={y + 19} textAnchor="end">最多装 {micro(box)} µF</text>
        </g>
      ) : null}
      <Wires wires={WIRES} joints={JOINTS} />
      {idle || empty ? null : <Lit path={LOOPS[on ? 'on' : 'off']} />}
      {!idle && on && capacitorAmps > 0.004 ? <Lit path={FLOWS.charge} /> : null}
      {idle || empty ? null : on ? (
        <>
          <Flow path={FLOWS.supply} moved={moved} wide={wide(amps + capacitorAmps)} />
          <Flow path={FLOWS.computer} moved={moved} wide={wide(amps)} />
          {capacitorAmps > 0.004 ? <Flow path={FLOWS.charge} moved={moved} wide={wide(capacitorAmps)} /> : null}
        </>
      ) : (
        <Flow path={FLOWS.feed} moved={moved} wide={wide(amps)} />
      )}
      <Battery x={AT.supply[0]} y={AT.supply[1]} volts="6 V" />

      <Switch x={X.switch} y={AT.switch[1]} half={30} closed={on} />
      <text className="d-text" x={X.switch + 8} y={AT.switch[1] + 25} textAnchor="middle">电源</text>
      <No x={X.switch - 16} y={AT.switch[1] + 20.5} n={1} />

      <rect className="cap-resistor" x={PINS.resistor[0][0]} y={AT.resistor[1] - 9} width={PINS.resistor[1][0] - PINS.resistor[0][0]} height="18" rx="2" />
      <text className="d-text" x={X.resistor} y={AT.resistor[1] + 25} textAnchor="middle">电阻</text>

      <rect className="d-gap" x={x - w} y={above} width={2 * w} height={below - above} />
      <path className={`cap-plates${tooBig ? ' is-over' : ''}`} d={`M${x - w} ${above}h${2 * w}M${x - w} ${below}h${2 * w}`} />
      <No x={x - 44} y={LABEL - 4.5} n={2} />
      <text className="d-text" x={x - 32} y={LABEL}>电容</text>

      <g transform={`translate(${AT.computer.join(' ')})`}>
        <path className="cap-stand" d="M-11 25h22" />
        <rect className={`cap-screen${mood === 'dead' || mood === 'sleepy' ? '' : ' is-lit'}`} x="-28" y="-25" width="56" height="46" rx="7" />
        <g transform="translate(0 -6) scale(0.62)">
          <Face mood={mood} x={0} y={0} />
        </g>
      </g>
      <No x={X.computer - 20} y={TOP - 34} n={3} />
      <text className="d-text" x={X.computer - 8} y={TOP - 29}>小电脑</text>
      <text className="d-value" x={X.computer + 34} y={TOP - 10} textAnchor="end">{idle ? '0.0' : volts.toFixed(1)} V</text>
    </svg>
  )
}

const TOP = AT.switch[1]
/** Under the capacitor, on the free side of its wire. */
const LABEL = 183
/** Left of the largest box. */
const LIMIT = 196
