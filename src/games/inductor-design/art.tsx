import { Face, mixHex, Smoke, type Mood } from '../how-smps-works/art'
import { packing, type Core } from '../magnetics/physics'
import { TALL } from './physics'

const INK = '#13233c'
/** Everything in the cut is drawn to scale, this many pixels per mm. */
const SCALE = 7
const LEG = 7.9 * SCALE
const FORMER = 1.2 * SCALE
const WALL = 4 * SCALE
const YOKE = 5 * SCALE
const MIDDLE = 168
const FLOOR = 262

/** The inductor cut open from top to bottom: ferrite, gap, and every turn on both sides of the leg. */
export function CutOpen({ core, turns, gap, wire, fill, celsius, vac, air, mood, burnt, scorched }: {
  core: Core
  turns: number
  /** mm */
  gap: number
  /** mm */
  wire: number
  fill: number
  celsius: number
  vac: number
  air: number
  mood: Mood
  /** The switch is gone. */
  burnt: boolean
  /** The winding is gone. */
  scorched: boolean
}) {
  const depth = core.window.depth * 1e3 * SCALE
  const tall = core.window.height * 1e3 * SCALE + 2 * FORMER
  const half = LEG + FORMER + depth + WALL
  const top = FLOOR - tall - 2 * YOKE
  const mid = top + YOKE + tall / 2
  const cut = Math.max(0, gap * SCALE)
  const full = Math.max(0, Math.min(1, (fill - 0.9) / 0.2))
  const heat = (celsius - 45) / 60
  const { perLayer, room } = packing(core, turns, wire / 1e3)
  const pitch = wire * SCALE
  const ceiling = FLOOR - (TALL.window.height * 1e3 * SCALE + 2 * FORMER + 2 * YOKE) - 12
  const roof = core === TALL ? ceiling : top - 12
  const lines = Math.max(0, Math.min(4, fill * 4))
  const window = (side: 1 | -1) => {
    const x = MIDDLE + side * (LEG + (FORMER + depth) / 2)
    return `M${x - (FORMER + depth) / 2} ${top + YOKE}h${FORMER + depth}v${tall}h${-(FORMER + depth)}z`
  }
  const level = Math.max(0, Math.min(1, (celsius - 20) / 100))
  return (
    <svg className="g-art" viewBox="0 0 440 278" aria-hidden="true">
      <rect className="choke-case" x="8" y={roof} width="322" height={FLOOR + 10 - roof} rx="8" />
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
      <g fill={scorched ? '#7b8798' : mixHex([217, 150, 84], [249, 100, 12], heat)} stroke={INK} strokeWidth="1.2">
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
        <text x={MIDDLE} y={FLOOR - YOKE - 34}>磁芯</text>
        <text x={MIDDLE} y={mid - cut / 2 - 7}>气隙</text>
      </g>
      {scorched ? <Smoke x={MIDDLE} y={top - 2} /> : null}

      <g className="choke-note">
        <text x="341" y="26">电网 {vac} V</text>
        <text x="341" y="48">空气 {air.toFixed(0)} °C</text>
      </g>
      <g transform="translate(372 66)">
        <rect x="-9" y="0" width="18" height="96" rx="9" fill="#fff" stroke={INK} strokeWidth="2.5" />
        <circle cy="98" r="14" fill={mixHex([34, 180, 95], [245, 158, 11], (celsius - 70) / 30)} stroke={INK} strokeWidth="2.5" />
        <rect x="-5" y={6 + 84 * (1 - level)} width="10" height={84 * level + 6} rx="5" fill={mixHex([34, 180, 95], [245, 158, 11], (celsius - 70) / 30)} />
        <path d="M9 22.8h12" stroke={INK} strokeWidth="2.5" />
        <text className="choke-note" x="25" y="28">100</text>
      </g>
      <g transform="translate(384 228)">
        <path className="g-pin" d="M-38 -14h10v7h-10zm0 16h10v7h-10zM28 -14h10v7H28zm0 16h10v7H28z" />
        <rect x="-29" y="-26" width="58" height="50" rx="10" fill={burnt ? '#7b8798' : '#3b82f6'} stroke={INK} strokeWidth="2.5" />
        <g className="g-chip">
          <Face mood={mood} x={0} y={-8} />
        </g>
        {burnt ? <Smoke x={0} y={-34} /> : null}
      </g>
    </svg>
  )
}
