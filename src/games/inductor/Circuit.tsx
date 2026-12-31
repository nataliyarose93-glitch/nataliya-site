import type { ReactNode } from 'react'
import { Face, type Mood } from '../how-smps-works/art'
import { Battery, Flow, Lit, No, Switch, Wires } from '../kit/drawing'
import { AT, BOARD, LOOPS, PINS, SLOTS, WIRES, X, type Loop } from './board'
import { FULL_AMPS, type Valve } from './physics'

type Props = {
  closed: boolean
  /** The way the current goes round now. */
  loop?: Loop
  amps: number
  /** Moves the dots along, in dot spacings. */
  moved: number
  henries: number
  mood: Mood
  valve?: Valve
  bang?: 'switch' | 'battery'
  label: string
  children?: ReactNode
}

/** Points right in the drawing; `turn` is how far to rotate it for a place and a way round. */
const ARROW = 'M-9 -9l15 9 -15 9zM8 -10v20'
const turnOf = ({ place, up }: Valve) => (place === 'switch' ? (up ? 180 : 0) : up ? -90 : 90)

const ValveMark = ({ valve }: { valve: Valve }) => {
  const [x, y] = SLOTS[valve.place].at
  return <path className="coil-valve" transform={`translate(${x} ${y}) rotate(${turnOf(valve)})`} d={ARROW} />
}

export const micro = (h: number) => {
  const v = h * 1e6
  return String(v >= 1000 ? Math.round(v / 50) * 50 : v >= 100 ? Math.round(v / 10) * 10 : Math.round(v))
}

/** Battery, switch, coil and lamp in one loop. Geometry comes from `board.ts`. */
export function Circuit({ closed, loop, amps, moved, henries, mood, valve, bang, label, children }: Props) {
  const slot = valve && SLOTS[valve.place]
  const size = Math.min(1.4, Math.max(0.7, 1.1 * (henries / 520e-6) ** 0.25))
  const turns = Math.round(4 * size)
  const half = Math.min(30, 5.5 * turns)
  const short = loop === 'shortSupply' || loop === 'shortCoil'
  const glow = Math.round(Math.min(1, amps / (FULL_AMPS * 0.6)) * 100)
  return (
    <svg className={`d-circuit${loop === 'round' ? ' is-off' : ''}`} viewBox={`0 0 ${BOARD.width} ${BOARD.height}`} role="group" aria-label={label}>
      <Wires wires={slot ? [...WIRES, ...slot.wires] : WIRES} joints={slot?.joints ?? []} />
      {loop ? (
        <>
          <Lit path={LOOPS[loop]} />
          <Flow path={LOOPS[loop]} moved={moved} wide={short ? 11 : 3.5 + 1.8 * amps} />
        </>
      ) : null}
      <Battery x={AT.battery[0]} y={AT.battery[1]} volts="12 V" />

      <Switch x={X.switch} y={AT.switch[1]} half={34} closed={closed} />
      <text className="d-text" x={X.switch + 8} y={AT.switch[1] + 25} textAnchor="middle">开关</text>
      <No x={X.switch - 16} y={AT.switch[1] + 20.5} n={1} />

      <rect className="d-gap" x={X.coil - half} y={AT.coil[1] - 3} width={half * 2} height="6" />
      <path className="d-wire" d={`M${PINS.coil[0][0]} ${AT.coil[1]}H${X.coil - half}M${X.coil + half} ${AT.coil[1]}H${PINS.coil[1][0]}`} />
      <path className="d-coil" d={`M${X.coil - half} ${AT.coil[1]}${`c0 -${17 * size} ${(2 * half) / turns} -${17 * size} ${(2 * half) / turns} 0`.repeat(turns)}`} />
      <No x={X.coil - 22} y={AT.coil[1] + 20.5} n={2} />
      <text className="d-text" x={X.coil - 10} y={AT.coil[1] + 25}>线圈</text>
      <text className="d-value" x={X.coil + 22} y={AT.coil[1] + 58} textAnchor="end">{amps.toFixed(1)} A</text>

      <g transform={`translate(${AT.lamp.join(' ')})`}>
        <circle className="coil-lamp" r="22" style={{ fill: `color-mix(in srgb, #ffd35c ${glow}%, #cfd8e3)` }} />
        <g transform="scale(0.68)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
      {children}
      {valve ? <ValveMark valve={valve} /> : null}
      {bang === 'switch' ? <Bang x={X.switch} y={AT.switch[1] - 24} /> : null}
      {bang === 'battery' ? <Bang x={X.battery} y={AT.battery[1] - 34} /> : null}
    </svg>
  )
}

const Bang = ({ x, y }: { x: number; y: number }) => (
  <path className="coil-bang" d={`M${x} ${y - 30}l7 17 17 -9 -8 17 18 7 -18 6 8 17 -17 -8 -7 17 -7 -17 -17 8 8 -17 -18 -6 18 -7 -8 -17 17 9z`} />
)
