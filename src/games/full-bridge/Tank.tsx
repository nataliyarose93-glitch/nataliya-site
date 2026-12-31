import { board, type Options } from './board'
import { TANK_ROOM, tankIn } from './tank'

/** The resonant tank, drawn over its place in a `FullBridge` with `room={TANK_ROOM}` and the same options. */
export function Tank({ live, ...options }: Options & { live: boolean }) {
  const { tankCoil, tankCapacitor } = tankIn(board(TANK_ROOM, options).link).pins
  const [[cx, y]] = tankCoil
  const [[left], [right]] = tankCapacitor
  return (
    <g>
      <path className="fb-back is-coil" d={`M${cx} ${y}h36`} />
      <path className={`fb-coil${live ? ' is-live' : ''}`} d={`M${cx} ${y}${'a4.5 9 0 0 1 9 0'.repeat(4)}`} />
      <rect className="fb-back" x={left} width={right - left} y={y - 12} height="24" />
      <path className="fb-plates" d={`M${left} ${y - 13}v26M${right} ${y - 13}v26`} />
      <text className="fb-text" x={cx + 20} y={y - 14} textAnchor="middle">线圈</text>
      <text className="fb-text" x={right + 9} y={y + 27} textAnchor="end">谐振电容</text>
    </g>
  )
}
