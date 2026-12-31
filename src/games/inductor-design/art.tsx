import { mixHex } from '../how-smps-works/art'
import { packing, type Core } from '../magnetics/physics'
import { HOT } from './level'
import { TALL } from './physics'

const INK = '#13233c'
/** Everything in the cut is drawn to scale, this many pixels per mm. */
const SCALE = 7
const LEG = 7.9 * SCALE
const FORMER = 1.2 * SCALE
const WALL = 4 * SCALE
const YOKE = 5 * SCALE
const MIDDLE = 158
const FLOOR = 262

type Props = {
  core: Core
  turns: number
  /** mm */
  gap: number
  /** mm */
  wire: number
  /** Neither is known before the coil is switched on. */
  fill?: number
  celsius?: number
}

/** The inductor cut open from top to bottom: ferrite, gap, and every turn on both sides of the leg. */
export function CutOpen({ core, turns, gap, wire, fill = 0, celsius }: Props) {
  const depth = core.window.depth * 1e3 * SCALE
  const tall = core.window.height * 1e3 * SCALE + 2 * FORMER
  const half = LEG + FORMER + depth + WALL
  const top = FLOOR - tall - 2 * YOKE
  const mid = top + YOKE + tall / 2
  const cut = Math.max(0, gap * SCALE)
  const full = Math.max(0, Math.min(1, (fill - 0.85) / 0.2))
  const heat = ((celsius ?? 45) - 45) / 60
  const { perLayer, room } = packing(core, turns, wire / 1e3)
  const pitch = wire * SCALE
  const ceiling = FLOOR - (TALL.window.height * 1e3 * SCALE + 2 * FORMER + 2 * YOKE) - 10
  const roof = core === TALL ? ceiling : top - 10
  const lines = Math.max(0, Math.min(4, fill * 4))
  const window = (side: 1 | -1) => {
    const x = MIDDLE + side * (LEG + (FORMER + depth) / 2)
    return `M${x - (FORMER + depth) / 2} ${top + YOKE}h${FORMER + depth}v${tall}h${-(FORMER + depth)}z`
  }
  const level = Math.max(0, Math.min(1, ((celsius ?? 25) - 20) / 100))
  const warmth = mixHex([34, 180, 95], [245, 158, 11], ((celsius ?? 25) - 70) / 30)
  return (
    <svg className="g-art" viewBox={`0 ${ceiling - 6} 402 ${FLOOR + 14 - ceiling}`} aria-hidden="true">
      {core === TALL ? null : <text className="choke-note" x={MIDDLE} y={roof - 12} textAnchor="middle">机箱矮了一截</text>}
      <rect className="choke-case" x="4" y={roof} width="308" height={FLOOR + 6 - roof} rx="8" />
      <path
        d={`M${MIDDLE - half} ${top}h${2 * half}v${tall + 2 * YOKE}h${-2 * half}z${window(-1)}${window(1)}`}
        fill={mixHex([143, 160, 182], [245, 158, 11], full)}
        fillRule="evenodd"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <g className="choke-flux">
        {[-1, 1].flatMap((side) =>
          Array.from({ length: 4 }, (_, i) => {
            const inner = LEG - 5 - i * 12
            const outer = LEG + FORMER + depth + 5 + i * 6
            const y = 6 + i * 7
            const x = side === 1 ? MIDDLE + inner : MIDDLE - outer
            return (
              <rect key={`${side}${i}`} x={x} y={top + YOKE - y} width={outer - inner} height={tall + 2 * y} rx="6" opacity={Math.max(0, Math.min(1, lines - i))} />
            )
          }),
        )}
      </g>
      {cut > 0 ? <rect x={MIDDLE - LEG} y={mid - cut / 2} width={2 * LEG} height={cut} fill="#ffe08a" stroke="#d99a00" strokeWidth="1.5" /> : null}
      <g fill={mixHex([217, 150, 84], [249, 100, 12], heat)} stroke={INK} strokeWidth="1.2">
        {[-1, 1].map((side) =>
          Array.from({ length: turns }, (_, n) => {
            const layer = Math.floor(n / perLayer)
            const x = MIDDLE + side * (LEG + FORMER + pitch * (layer + 0.5))
            const y = top + YOKE + FORMER + pitch * ((n % perLayer) + 0.5)
            return <circle key={`${side}${n}`} cx={x} cy={y} r={pitch / 2 - 0.4} className={layer >= room ? 'choke-spill' : undefined} />
          }),
        )}
      </g>
      <g className="choke-note is-part" textAnchor="middle">
        <text x={MIDDLE} y={FLOOR - YOKE - 24}>磁芯</text>
        <text x={MIDDLE} y={mid - cut / 2 - 9}>气隙</text>
      </g>

      <g transform={`translate(334 ${FLOOR - 128})`}>
        <rect x="-10" y="0" width="20" height="112" rx="10" fill="#fff" stroke={INK} strokeWidth="2.5" />
        <circle cy="114" r="16" fill={warmth} stroke={INK} strokeWidth="2.5" />
        <rect x="-6" y={6 + 100 * (1 - level)} width="12" height={100 * level + 6} rx="6" fill={warmth} />
        <path d={`M11 ${6 + 100 * (1 - (HOT - 20) / 100)}h11`} stroke="currentColor" strokeWidth="3" />
        <text className="choke-note choke-degrees" x="24" y={6 + 100 * (1 - (HOT - 20) / 100) + 7}>{HOT}</text>
      </g>
    </svg>
  )
}
