import { Face, type Mood } from '../how-smps-works/art'
import { dotWidth, lengthOf, type Place } from '../full-bridge/board'
import { BOARD, FLOWS, JOINTS, PINS, WIRES } from './board'
import type { Phase } from './waves'

const line = (points: Place[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const WIRE = WIRES.map(line).join('')
const GAP = 16

type Props = {
  /** Undefined while nothing switches. */
  phase?: Phase
  /** Through the coil, and how much of it the switch takes at this moment. The diode takes the rest. */
  coilAmps: number
  amps: number
  volts: number
  loadAmps: number
  from: number
  bus: number
  /** Side of the chip, as a share of the largest one. */
  chip: number
  /** How hot the chip is drawn, from 0 to 1, and how it ends. */
  glow: number
  end?: 'bang' | 'burnt'
  charge: number
  mood: Mood
}

const No = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g className="fb-no" transform={`translate(${x} ${y})`}>
    <circle r="9" />
    <text y="4.6" textAnchor="middle">{n}</text>
  </g>
)

/** Chip on the left of the switch, linked to it by a dashed line that is not a wire. */
const CHIP = { x: 124, y: 121, side: 50 }

/** The boost stage with the current where it flows at this moment. Left out: rectifier, wiring, gate drive, control. */
export function Circuit({ phase, coilAmps, amps, volts, loadAmps, from, bus, chip, glow, end, charge, mood }: Props) {
  const running = phase && !end
  const through = Math.max(0, Math.min(coilAmps, amps))
  const over = coilAmps - through
  const moved = (charge % 1) * GAP
  const flow = (path: Place[], current: number, tone: string, shift = 0) =>
    Math.abs(current) > 0.15 ? (
      <g className={`pd-${tone}`}>
        <path className="fb-lit" d={line(path)} />
        <path className="fb-flow" d={line(path)} strokeWidth={dotWidth(current)} strokeDashoffset={shift - Math.sign(current) * moved} />
      </g>
    ) : null
  const [sx] = PINS.switch[0]
  const sy = (PINS.switch[0][1] + PINS.switch[1][1]) / 2
  const [dx, dy] = PINS.diode[0]
  const [cx, cy] = PINS.capacitor[0]
  const [lx, ly] = [PINS.load[0][0], (PINS.load[0][1] + PINS.load[1][1]) / 2]
  const [ix, iy] = PINS.input[0]
  const closed = phase === 'on' || phase === 'closing'
  const side = CHIP.side * chip
  const main = through > over ? 'a' : 'b'

  return (
    <svg
      className="fb"
      viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
      role="img"
      aria-label={
        end ? '开关管烧坏了'
        : `升压电路，输入 ${from} 伏，母线 ${bus} 伏。${phase ? `开关上 ${volts.toFixed(0)} 伏，流过 ${through.toFixed(1)} 安，二极管流过 ${over.toFixed(1)} 安` : '开关没动，母线已带电'}`
      }
    >
      <path className="fb-wire" d={WIRE} />
      {running ? (
        <>
          {flow(FLOWS.coil, coilAmps, main)}
          {flow(FLOWS.switch, through, 'a', lengthOf(FLOWS.coil) % GAP)}
          {flow(FLOWS.diode, over, 'b', lengthOf(FLOWS.coil) % GAP)}
          {flow(FLOWS.back, over, 'b')}
          {flow(FLOWS.capacitor, over - loadAmps, over > loadAmps ? 'b' : 'kept')}
          {flow(FLOWS.load, loadAmps, over > loadAmps ? 'b' : 'kept')}
        </>
      ) : null}
      {JOINTS.map(([x, y]) => <circle key={`${x} ${y}`} className="fb-joint" cx={x} cy={y} r="4.5" />)}

      <g className="fb-part">
        <rect x={ix - 17} y={iy} width="34" height="58" rx="6" />
        <path d={`M${cx - 13} ${cy}h26m-26 14h26`} strokeWidth="5" />
      </g>
      <text className="fb-text" x={ix} y={iy + 18} textAnchor="middle">＋</text>
      <text className="fb-text" x={ix} y={iy + 51} textAnchor="middle">−</text>
      <g className="fb-hv">
        <rect x="1" y={BOARD.height - 20} width="86" height="20" rx="6" />
        <text x="44" y={BOARD.height - 5} textAnchor="middle">输入 {from} V</text>
        <rect x={BOARD.width - 87} y="1" width="86" height="20" rx="6" />
        <text x={BOARD.width - 44} y="16" textAnchor="middle">母线 {bus} V</text>
      </g>

      <path className="fb-back is-coil" d={line(PINS.coil)} />
      <path className={`fb-coil pd-${main}${running ? ' is-live' : ''}`} d={`M${PINS.coil[0].join(' ')}${'a7 10 0 0 1 14 0'.repeat(4)}`} />
      <text className="fb-text" x={(PINS.coil[0][0] + PINS.coil[1][0]) / 2} y="74" textAnchor="middle">线圈</text>

      <path className="pd-link" d={`M${CHIP.x + side / 2} ${CHIP.y}H${sx - 20}`} />
      <rect className="pd-chip" x={CHIP.x - side / 2} y={CHIP.y - side / 2} width={side} height={side} rx="3" />
      <rect className={`pd-glow${end ? ' is-burnt' : ''}`} x={CHIP.x - side / 2} y={CHIP.y - side / 2} width={side} height={side} rx="3" opacity={end ? 1 : glow} />
      <text className="fb-text" x={CHIP.x} y={CHIP.y + 45} textAnchor="middle">芯片</text>
      <No x={CHIP.x - 28} y={CHIP.y + 40} n={2} />

      <g className={`fb-switch is-a is-${closed ? 'on' : 'off'}`} transform={`translate(${sx} ${sy})`}>
        <rect className="fb-back" x="-7" y="-23" width="14" height="46" />
        <path d={closed ? 'M0 -23V23' : phase === 'opening' ? 'M0 -23V-10M0 23V11L-4 -9' : 'M0 -23V-10M0 23V11L-15 -8'} />
        <circle cy="-10" r="3.5" />
        <circle cy="11" r="3.5" />
      </g>
      <No x={sx + 21} y={sy - 12} n={1} />
      <text className="fb-text" x={sx + 11} y={sy + 16}>开关</text>

      <path className="fb-diode" d={`M${dx} ${dy - 9}L${dx + 17} ${dy}L${dx} ${dy + 9}zM${dx + 18} ${dy - 10}v20`} />
      <text className="fb-text" x={dx + 11} y={dy + 25} textAnchor="middle">二极管</text>
      <text className="fb-text" x={cx - 18} y={cy + 34} textAnchor="middle">电容</text>

      <g className={`fb-load${running ? ' is-lit' : ''}`} transform={`translate(${lx} ${ly})`}>
        <rect x="-20" y="-20" width="40" height="40" rx="8" />
        <g transform="scale(0.62)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
      <text className="fb-text" x={lx} y={BOARD.height - 4} textAnchor="middle">后级</text>

      {end === 'bang' ? (
        <path className="fb-bang" transform={`translate(${sx} ${sy})`} d="M0 -34l8 18 18 -11 -7 20 21 7 -21 7 7 20 -18 -11 -8 18 -8 -18 -18 11 7 -20 -21 -7 21 -7 -7 -20 18 11z" />
      ) : null}
      {end === 'burnt' ? (
        <path className="pd-smoke" d={`M${CHIP.x - 12} ${CHIP.y - side / 2 - 4}q-7 -8 0 -15t0 -13M${CHIP.x} ${CHIP.y - side / 2 - 4}q-7 -8 0 -15t0 -13M${CHIP.x + 12} ${CHIP.y - side / 2 - 4}q-7 -8 0 -15t0 -13`} />
      ) : null}
    </svg>
  )
}
