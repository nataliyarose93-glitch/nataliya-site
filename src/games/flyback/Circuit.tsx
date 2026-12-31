import { Face, type Mood } from '../how-smps-works/art'
import { dotWidth, lengthOf, type Place } from '../full-bridge/board'
import { winding } from '../full-bridge/FullBridge'
import { BOARD, FLOWS, JOINTS, PINS, WIRES } from './board'
import { FULL_AMPS, PRIMARY_TURNS, type State } from './physics'

const line = (points: Place[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const WIRE = WIRES.map(line).join('')
const GAP = 16
/** Bends drawn for the 60 turns on the left. */
const LEFT_BENDS = 9

type Props = {
  /** Undefined without power. */
  state?: State
  /** What the core holds, as current on the left. On the right it is that times the ratio of the turns. */
  amps: number
  loadAmps: number
  volts: number
  bus: number
  turns: number
  /** Moves the dots along, in dot spacings. */
  charge: number
  burst?: boolean
  mood: Mood
  name: string
}

const No = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g className="fb-no" transform={`translate(${x} ${y})`}>
    <circle r="9" />
    <text y="4.6" textAnchor="middle">{n}</text>
  </g>
)

/** The flyback with the current where it flows at this moment. Left out: clamp, leakage, gate drive and control. */
export function Circuit({ state, amps, loadAmps, volts, bus, turns, charge, burst, mood, name }: Props) {
  const on = state === 'store' && !burst
  const right = state === 'release' ? (amps * PRIMARY_TURNS) / turns : 0
  const spare = right - loadAmps
  const moved = (charge % 1) * GAP
  const flow = (path: Place[], current: number, end = 0) => (
    <path className="fb-flow" d={line(path)} strokeWidth={dotWidth(current)} strokeDashoffset={end - Math.sign(current) * moved} />
  )
  const [px, high] = PINS.primary[0]
  const low = PINS.primary[1][1]
  const [sx] = PINS.secondary[0]
  const [wx] = PINS.switch[0]
  const wy = (PINS.switch[0][1] + PINS.switch[1][1]) / 2
  const [dx, dy] = PINS.diode[0]
  const [lx, ly] = [PINS.load[0][0], (PINS.load[0][1] + PINS.load[1][1]) / 2]
  const middle = (high + low) / 2
  const full = Math.min(1, (amps / FULL_AMPS) ** 2)

  return (
    <svg
      className={`fb ${on ? 'is-a' : state === 'release' ? 'is-b' : 'is-idle'}`}
      viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
      role="img"
      aria-label={
        burst ? '磁芯存满，开关管炸了'
        : `反激电路，母线 ${bus} 伏，左边 ${PRIMARY_TURNS} 圈，右边 ${turns} 圈。${
            on ? `开关接通，左边的电流 ${amps.toFixed(2)} 安，正在升高`
            : state === 'release' ? `开关断开，右边的电流 ${right.toFixed(1)} 安，正在降低`
            : state ? '开关断开，磁芯空了' : '开关没动，母线已带电'
          }${state ? `，输出 ${volts.toFixed(1)} 伏` : ''}`
      }
    >
      <rect className="fy-store" x={px + 4} y={high - 6} width={sx - px - 8} height={low - high + 12} rx="6" opacity={burst ? 1 : full} />
      <path className="fb-wire" d={WIRE} />
      {on ? <><path className="fb-lit" d={line(FLOWS.store)} />{flow(FLOWS.store, amps)}</> : null}
      {state === 'release' && amps > 0.002 ? (
        <><path className="fb-lit" d={line(FLOWS.release)} />{flow(FLOWS.release, right, lengthOf(FLOWS.release) % GAP)}</>
      ) : null}
      {state && loadAmps > 0 ? (
        <>
          <g className={state === 'release' ? '' : 'fy-kept'}>
            <path className="fb-lit" d={line(FLOWS.load)} />
            {flow(FLOWS.load, loadAmps)}
          </g>
        </>
      ) : null}
      {state && Math.abs(spare) > 0.01 ? <g className={state === 'release' ? '' : 'fy-kept'}>{flow(FLOWS.capacitor, spare)}</g> : null}
      {JOINTS.map(([x, y]) => <circle key={y} className="fb-joint" cx={x} cy={y} r="4.5" />)}

      <g className="fb-part">
        <rect x={PINS.bus[0][0] - 17} y={PINS.bus[0][1]} width="34" height="58" rx="6" />
        <path d={`M${PINS.capacitor[0][0] - 13} ${PINS.capacitor[0][1]}h26m-26 14h26`} strokeWidth="5" />
      </g>
      <text className="fb-text" x={PINS.bus[0][0]} y={PINS.bus[0][1] + 18} textAnchor="middle">＋</text>
      <text className="fb-text" x={PINS.bus[0][0]} y={PINS.bus[1][1] - 7} textAnchor="middle">−</text>
      <g className="fb-hv">
        <rect x="2" y="1" width="86" height="20" rx="6" />
        <text x="45" y="16" textAnchor="middle">母线 {bus} V</text>
      </g>

      <path className="fb-back is-coil" d={line(PINS.primary)} />
      <path className="fb-back is-coil" d={line(PINS.secondary)} />
      <path className={`fb-coil${on ? ' is-live' : ''}`} d={winding(PINS.primary, LEFT_BENDS, 1)} strokeWidth="3.5" />
      <path className={`fb-coil${right > 0 ? ' is-live' : ''}`} style={{ strokeWidth: Math.min(4, ((low - high) / turns) * 0.62) }}
        d={winding([[sx, high], [sx, low]], turns, -1)} />
      {[-3, 3].map((x) => (
        <path key={x} className="fb-core" d={`M${BOARD.core + x} ${high - 6}V${middle - 5}M${BOARD.core + x} ${middle + 5}V${low + 6}`} />
      ))}
      <circle className="fb-dot" cx={px - 9} cy={high + 4} r="3" />
      <circle className="fb-dot" cx={sx + 9} cy={low - 4} r="3" />
      <text className="fb-text" x={BOARD.core + 6} y="32" textAnchor="middle">磁芯</text>
      <text className="fb-text is-a" x={px - 13} y={middle + 5} textAnchor="end">左 {PRIMARY_TURNS} 圈</text>
      {on ? <text className="fb-text is-a" x={px - 13} y={middle + 24} textAnchor="end">{amps.toFixed(2)} A</text> : null}
      <text className="fb-text is-b" x={sx + 14} y={middle + 5}>右 {turns} 圈</text>
      {right > 0 ? <text className="fb-text is-b" x={sx + 14} y={middle + 24}>{right.toFixed(1)} A</text> : null}
      <text className="fb-text is-soft" x={BOARD.core} y="205" textAnchor="middle">隔离</text>

      <g className={`fb-switch is-a is-${on ? 'on' : 'off'}`} transform={`translate(${wx} ${wy})`}>
        <rect className="fb-back" x="-7" y="-22" width="14" height="44" />
        <path d={on ? 'M0 -22V22' : 'M0 -22V-10M0 22V11L-15 -8'} />
        <circle cy="-10" r="3.5" />
        <circle cy="11" r="3.5" />
      </g>
      <text className="fb-text" x={wx - 20} y={wy + 5} textAnchor="end">开关</text>

      <path className="fb-diode" d={`M${dx} ${dy - 9}L${dx + 17} ${dy}L${dx} ${dy + 9}zM${dx + 18} ${dy - 10}v20`} />
      <text className="fb-text" x={dx + 11} y="32" textAnchor="middle">二极管</text>
      <text className="fb-text" x={PINS.capacitor[0][0] - 18} y={PINS.capacitor[0][1] + 32} textAnchor="middle">电容</text>

      <g className={`fb-load${state && volts > 1 ? ' is-lit' : ''}`} transform={`translate(${lx} ${ly})`}>
        <rect x="-20" y="-20" width="40" height="40" rx="8" />
        <g transform="scale(0.62)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
      <text className="fb-text" x={lx} y="206" textAnchor="middle">{name}</text>
      {state ? <text className="fb-volts" x={BOARD.width - 2} y="33" textAnchor="end">{volts.toFixed(1)} V</text> : null}

      {burst ? (
        <path className="fb-bang" transform={`translate(${wx} ${wy})`} d="M0 -34l8 18 18 -11 -7 20 21 7 -21 7 7 20 -18 -11 -8 18 -8 -18 -18 11 7 -20 -21 -7 21 -7 -7 -20 18 11z" />
      ) : null}
      <No x={BOARD.core - 21} y={27} n={1} />
      <No x={wx - 62} y={wy} n={2} />
      <No x={PINS.capacitor[0][0] + 14} y={27} n={3} />
    </svg>
  )
}
