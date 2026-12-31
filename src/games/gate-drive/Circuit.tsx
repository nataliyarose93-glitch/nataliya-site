import { Face, type Mood } from '../how-smps-works/art'
import { dotWidth, lengthOf, type Place } from '../full-bridge/board'
import { BOARD, flowOf, innerPath, JOINTS, MIDDLE, PINS, WIRES, type Arm } from './board'
import { DRIVE, INNER, LOAD, type Sample } from './physics'

const line = (points: Place[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const WIRE = WIRES.map(line).join('')
const GAP = 16
const NAMES: Record<Arm, string> = { upper: '上管', lower: '下管' }
const TONE: Record<Arm, 'a' | 'b'> = { upper: 'b', lower: 'a' }

type Props = {
  /** Undefined while nothing switches. */
  now?: Sample
  wake: number
  bus: number
  ohms: number
  below: number
  /** The middle moves so fast that charge crosses inside the switches. */
  shoves?: 'up' | 'down'
  /** Both switches connect bus to bus. */
  short?: boolean
  bang?: boolean
  charge: number
  mood: Mood
}

const No = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g className="fb-no" transform={`translate(${x} ${y})`}>
    <circle r="9" />
    <text y="4.6" textAnchor="middle">{n}</text>
  </g>
)

/**
 * One leg of a bridge with a driver and a gate resistor for each switch. Left out: the supplies of the
 * drivers, wiring inductance, snubbers, protection and the other leg.
 */
export function Circuit({ now, wake, bus, ohms, below, shoves, short, bang, charge, mood }: Props) {
  const moved = (charge % 1) * GAP
  const flow = (path: Place[], amps: number, tone: string, shift = 0) =>
    Math.abs(amps) > 0.4 ? (
      <g className={`gd-${tone}`}>
        <path className="fb-lit" d={line(path)} />
        <path className="fb-flow" d={line(path)} strokeWidth={dotWidth(amps)} strokeDashoffset={shift - Math.sign(amps) * moved} />
      </g>
    ) : null
  const closed = (arm: Arm) => !!now && now.gate[arm] > wake
  const [lx] = PINS.load[0]
  const ly = (PINS.load[0][1] + PINS.load[1][1]) / 2
  const [bx, by] = PINS.bus[0]
  const tone = (arm: Arm) => (short ? 'short' : TONE[arm])
  // A diode only gets current once the middle has reached the bus, and an open switch gets none. What charges the
  // capacitances and rings is in the waveform and not in the drawing.
  const upper = !now ? 0 : short ? Math.max(LOAD, now.amps.upper) : now.volts.upper > 0.05 * bus ? 0 : Math.max(-LOAD, Math.min(0, now.amps.upper))
  const lower = LOAD + upper
  const carrier = -upper > lower ? 'upper' : 'lower'

  return (
    <svg
      className="fb"
      viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
      role="img"
      aria-label={
        bang ? '桥臂短路，管子炸了'
        : `一条桥臂，母线 ${bus} 伏，栅极电阻 ${ohms} 欧。${
            now ? `上管${closed('upper') ? '通' : '断'}，下管${closed('lower') ? '通' : '断'}，中点 ${now.volts.lower.toFixed(0)} 伏` : '开关没动，母线已带电'
          }`
      }
    >
      <path className="fb-wire" d={WIRE} />
      {now && !bang ? (
        <>
          {flow(flowOf.load, LOAD, tone(carrier))}
          {flow(flowOf.upper(!closed('upper')), upper, tone('upper'))}
          {flow(flowOf.lower(false), lower, tone('lower'), lengthOf(flowOf.load) % GAP)}
          {(['upper', 'lower'] as const).map((arm) => {
            const amps = now.drive[arm]
            // An amp at most, so the dots are small. The size follows the same formula as the rest.
            return Math.abs(amps) > 0.05 ? (
              <path
                key={arm}
                className={`fb-flow gd-${TONE[arm]}`}
                d={line(flowOf.gate(arm))}
                strokeWidth={dotWidth(amps)}
                strokeDashoffset={-Math.sign(amps) * moved}
              />
            ) : null
          })}
        </>
      ) : null}
      {JOINTS.map(([x, y]) => <circle key={`${x} ${y}`} className="fb-joint" cx={x} cy={y} r="4" />)}

      <g className="fb-part">
        <rect x={bx - 16} y={by} width="32" height="58" rx="6" />
      </g>
      <text className="fb-text" x={bx} y={by + 18} textAnchor="middle">＋</text>
      <text className="fb-text" x={bx} y={by + 51} textAnchor="middle">−</text>
      <g className="fb-hv">
        <rect x="1" y={BOARD.height - 20} width="86" height="20" rx="6" />
        <text x="44" y={BOARD.height - 5} textAnchor="middle">母线 {bus} V</text>
      </g>

      {(['upper', 'lower'] as const).map((arm) => {
        const [sx, top] = PINS[arm][0]
        const y = (top + PINS[arm][1][1]) / 2
        const [gx, gy] = PINS[`${arm}Gate`][0]
        const [dx, low] = PINS[`${arm}Diode`][0]
        const high = PINS[`${arm}Diode`][1][1]
        const [rx, ry] = PINS[`${arm}Resistor`][0]
        const [vx, vy] = PINS[`${arm}Driver`][0]
        const inner = innerPath(arm)
        const lifted = shoves && arm === 'upper'
        const sent = now && (now.gate[arm] + now.drive[arm] * (ohms + INNER) > DRIVE / 2 ? DRIVE : -below)
        // Told to open, and still conducting.
        const opening = closed(arm) && sent !== DRIVE
        return (
          <g key={arm}>
            <path className={`gd-inner${shoves ? ' is-live' : ''}`} d={line(inner)} />
            <path className={`gd-plates${shoves ? ' is-live' : ''}`} d={`M${inner[1][0] - 7} ${gy - 13}h14m-14 5h14`} />
            <g className={`fb-switch is-${TONE[arm]} is-${closed(arm) ? 'on' : 'off'}`} transform={`translate(${sx} ${y})`}>
              <rect className="fb-back" x="-7" y="-17" width="14" height="34" />
              <path d={opening ? 'M0 -17V-9M0 17V10L4 -7' : closed(arm) ? 'M0 -17V17' : 'M0 -17V-9M0 17V10L13 -7'} />
              <circle cy="-9" r="3.2" />
              <circle cy="10" r="3.2" />
            </g>
            <path className={`gd-gate is-${TONE[arm]}${lifted ? ' is-lifted' : ''}`} d={`M${gx + 1} ${gy - 11}v22`} />
            {lifted ? <path className="gd-shove" d={shoves === 'up' ? `M${gx - 22} ${gy + 20}v-13m-5 5l5 -6 5 6` : `M${gx - 22} ${gy + 7}v13m-5 -5l5 6 5 -6`} /> : null}
            <path className="fb-diode" d={`M${dx - 8} ${low - 2}L${dx} ${high + 4}L${dx + 8} ${low - 2}zM${dx - 9} ${high + 3}h18`} />
            <text className={`fb-text is-${TONE[arm]}`} x={dx + 15} y={(low + high) / 2 + 5}>{NAMES[arm]}</text>
            <g className="fb-part">
              <rect x={vx - 42} y={vy - 10} width="42" height="46" rx="6" />
              <rect x={rx} y={ry - 7} width="30" height="14" rx="2" />
            </g>
            <text className="fb-text gd-small" x={vx - 21} y={vy + 8} textAnchor="middle">驱动</text>
            <text className="fb-text gd-small is-soft" x={vx - 21} y={vy + 27} textAnchor="middle">
              {sent === undefined ? '' : `${sent < 0 ? '−' : ''}${+Math.abs(sent).toFixed(1)} V`}
            </text>
            <text className="fb-text gd-small" x={rx + 15} y={ry - 12} textAnchor="middle">{ohms} Ω</text>
          </g>
        )
      })}
      <No x={160} y={PINS.lowerGate[0][1] + 16} n={1} />
      <No x={MIDDLE[0] + 62} y={MIDDLE[1]} n={2} />
      <No x={MIDDLE[0] + 20} y={BOARD.height - 14} n={3} />
      <text className="fb-text" x={MIDDLE[0] + 76} y={MIDDLE[1] - 8}>中点</text>

      <g className={`fb-load${now && !bang ? ' is-lit' : ''}`} transform={`translate(${lx} ${ly})`}>
        <rect x="-22" y="-22" width="44" height="44" rx="8" />
        <g transform="scale(0.62)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
      <text className="fb-text gd-small" x={lx} y={BOARD.height - 4} textAnchor="middle">线圈 {LOAD} A</text>
      {bang ? (
        <path className="fb-bang" transform={`translate(${MIDDLE[0]} ${MIDDLE[1]})`} d="M0 -34l8 18 18 -11 -7 20 21 7 -21 7 7 20 -18 -11 -8 18 -8 -18 -18 11 7 -20 -21 -7 21 -7 -7 -20 18 11z" />
      ) : null}
    </svg>
  )
}
