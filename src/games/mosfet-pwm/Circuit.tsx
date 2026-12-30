import { Face, mixHex, type Mood } from '../how-smps-works/art'
import { AT, BOARD, CHIP, FLOWS, JOINTS, LOOPS, PINS, WIRES, type Point } from './board'
import { AMPS } from './physics'

const line = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const WIRE = WIRES.map(line).join('')

type Props = {
  /** Which switch conducts. Undefined without power. */
  on?: boolean
  amps: number
  /** Moves the dots along, in dot spacings. */
  charge: number
  /** From 0 at a change-over of the switches to 1 when its heat has arrived in the chip. */
  drop?: number
  celsius: number
  limit?: number
  /** Relative size of the coil. */
  coil: number
  henries: number
  mood: Mood
}

const Lever = ({ closed }: { closed: boolean }) => (
  <>
    <path d={closed ? 'M-30 0H30' : 'M-30 0H-13L10 -15M13 0H30'} />
    <circle cx="-13" cy="0" r="3.5" />
    <circle cx="13" cy="0" r="3.5" />
  </>
)

const No = ({ at: [x, y], n }: { at: Point; n: number }) => (
  <g className="pwm-no" transform={`translate(${x} ${y})`}>
    <circle r="8.5" />
    <text y="4.3" textAnchor="middle">{n}</text>
  </g>
)

/** The converter with the current where it flows at this moment. Geometry comes from `board.ts`. */
export function Circuit({ on, amps, charge, drop, celsius, limit, coil, henries, mood }: Props) {
  const powered = on !== undefined
  const heat = Math.max(0, Math.min(1, (celsius - 48) / 24))
  const loop = on ? LOOPS.on : LOOPS.off
  const spare = amps - AMPS
  const moved = (charge % 1) * 16
  const half = 20 * coil
  const [ux, uy] = AT.upper
  const falling = drop !== undefined && drop < 1
  return (
    <svg
      className={`pwm-circuit${powered ? (on ? ' is-on' : ' is-off') : ''}`}
      viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
      role="img"
      aria-label={
        !powered ? '还没通电的电路：电池、上管、下管、线圈、电容和小灯'
        : on ? `上管接通，电流从电池经过线圈到小灯，${amps.toFixed(1)} 安，正在升高`
        : `上管断开，下管接通，电流不经过电池，绕着小圈走，${amps.toFixed(1)} 安，正在降低`
      }
    >
      <rect className="pwm-chip" {...CHIP} rx="14" fill={mixHex([255, 255, 255], [255, 158, 66], heat)} />
      <path className="pwm-wire" d={WIRE} />
      {powered ? (
        <>
          <path className="pwm-lit" d={line(loop)} />
          <path className="pwm-flow" d={line(on ? FLOWS.on : FLOWS.off)} strokeWidth={3.5 + 4 * Math.abs(amps)} strokeDashoffset={-Math.sign(amps) * moved} />
          {/* The capacitor takes what the coil gives too much and returns it, so the lamp's current stays the same. */}
          <path className="pwm-flow" d={line(FLOWS.capacitor)} strokeWidth={8 * Math.abs(spare)} strokeDashoffset={-Math.sign(spare) * moved} />
          <path className="pwm-flow" d={line(FLOWS.load)} strokeWidth={3.5 + 4 * AMPS} strokeDashoffset={-moved} />
        </>
      ) : null}
      {JOINTS.map(([x, y]) => (
        <circle key={`${x} ${y}`} className="pwm-joint" cx={x} cy={y} r="4.5" />
      ))}

      <g className="pwm-part">
        <rect x={AT.battery[0] - 17} y={PINS.battery[0][1]} width="34" height="52" rx="6" />
        <path d={`M${AT.capacitor[0] - 15} ${PINS.capacitor[0][1]}h30m-30 14h30`} strokeWidth="5" />
      </g>
      <text className="pwm-text" x={AT.battery[0]} y={AT.battery[1] - 9} textAnchor="middle">＋</text>
      <text className="pwm-text" x={AT.battery[0]} y={AT.battery[1] + 20} textAnchor="middle">−</text>
      <text className="pwm-text" x={AT.battery[0] - 18} y="42">12 V</text>
      <text className="pwm-text" x={AT.capacitor[0] - 20} y={AT.capacitor[1] + 24} textAnchor="end">电容</text>

      <rect className="pwm-gap" x={AT.coil[0] - half} y={AT.coil[1] - 3} width={half * 2} height="6" />
      <path className="pwm-coil" d={`M${AT.coil[0] - half} ${AT.coil[1]}${`c0 ${-19 * coil} ${10 * coil} ${-19 * coil} ${10 * coil} 0`.repeat(4)}`} />
      <text className="pwm-text" x={AT.coil[0] + 9} y={AT.coil[1] + 23} textAnchor="middle">线圈 {(henries * 1e6).toFixed(0)} µH</text>
      {powered ? (
        <text className="pwm-amps" x={AT.coil[0] + 9} y={AT.coil[1] + 44} textAnchor="middle">
          {amps.toFixed(1)} A {on ? '↗' : '↘'}
        </text>
      ) : null}
      <No at={[AT.coil[0] - 48 + 9, AT.coil[1] + 18.5]} n={2} />

      <g className={`pwm-switch${on ? ' is-closed' : ''}`} transform={`translate(${ux} ${uy})`}>
        <rect x="-14" y="-4" width="28" height="8" />
        <Lever closed={on === true} />
      </g>
      <text className="pwm-text is-chip" x={ux + 6} y="32" textAnchor="middle">上管</text>
      <No at={[ux - 20, 27.5]} n={1} />
      <g className={`pwm-switch is-lower${on === false ? ' is-closed' : ''}`} transform={`translate(${AT.lower.join(' ')}) rotate(90)`}>
        <rect x="-14" y="-4" width="28" height="8" />
        <Lever closed={on === false} />
      </g>
      <text className="pwm-text is-chip" x={AT.lower[0] + 7} y={AT.lower[1] + 34} textAnchor="start">下管</text>

      <No at={[70, 105]} n={3} />
      <text className="pwm-celsius" x="112" y="112" textAnchor="middle">{celsius.toFixed(0)} °C</text>
      {limit ? <text className="pwm-text is-chip is-small" x="104" y="132" textAnchor="middle">本例最多 {limit} °C</text> : null}

      {falling ? (
        <>
          <path className="pwm-spark" opacity={1 - drop} transform={`translate(${ux} ${uy - 5})`} d="M0 -19l4 11 11 -6 -5 11 12 4 -12 4 5 11 -11 -5 -4 12 -4 -12 -11 5 5 -11 -12 -4 12 -4 -5 -11 11 6z" />
          <path className="pwm-drop" transform={`translate(${ux} ${uy + 8 + drop * 34})`} d="M0 -8c4 6 6 8 6 11a6 6 0 0 1 -12 0c0 -3 2 -5 6 -11z" />
        </>
      ) : null}

      <g className={`pwm-lamp${powered ? ' is-lit' : ''}`} transform={`translate(${AT.load.join(' ')})`}>
        <circle r="24" />
        <g transform="scale(0.72)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
    </svg>
  )
}
