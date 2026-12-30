import { Face, Smoke, type Mood } from '../how-smps-works/art'

/*
 * The scene follows `sim/phase-shift/run.py`: the top rail is the bus, the bottom rail 0 V, the two
 * uprights are the legs, a clamp is a switch, a hand is a midpoint and the plank is the primary.
 */

export type Hand = {
  /** 0 on the bottom rail, 1 on the top rail. */
  height: number
  /** Which clamp holds it. None during the dead time. */
  held: 'top' | 'bottom' | null
  /** 0 to 1: how hard it was just slammed the rest of the way. */
  slam: number
  /** 0 to 1: how hot its switches are. */
  heat: number
}

type Props = {
  left: Hand
  right: Hand
  /** Counts up while energy rolls down the plank. */
  roll: number
  /** 1 is the rated 48 V. */
  glow: number
  burst: boolean
  load: number
  vbus: number
  mood: Mood
}

const TOP = 84
const BOTTOM = 206
const LEFT = 84
const RIGHT = 316
const LAMPS = [30, 87, 144, 200, 256, 313, 370]
const lampY = (x: number) => 22 - 14 * ((x - 200) / 200) ** 2
const PEOPLE = [22, 378, 54, 346, 86, 314, 38, 362, 70, 330]
const SHIRTS = ['#5aa0ff', '#22b45f', '#c084fc', '#5fc9c0', '#f3a6c0']

function Clamp({ x, y, shut }: { x: number; y: number; shut: boolean }) {
  const d = shut ? 13 : 20
  return (
    <g className={`arm-clamp${shut ? ' is-shut' : ''}`}>
      <rect x={x - d - 9} y={y - 11} width="12" height="22" rx="4" />
      <rect x={x + d - 3} y={y - 11} width="12" height="22" rx="4" />
    </g>
  )
}

export function Market({ left, right, roll, glow, burst, load, vbus, mood }: Props) {
  const y = (h: Hand) => BOTTOM - (BOTTOM - TOP) * h.height
  const a = y(left)
  const b = y(right)
  const tilt = left.height - right.height
  const push = Math.abs(tilt) > 0.5
  const lit = burst ? 0 : Math.min(1, glow)
  const hands: [number, number, Hand][] = [
    [LEFT, a, left],
    [RIGHT, b, right],
  ]
  return (
    <svg className="g-art arm-art" viewBox="0 0 400 290" aria-hidden="true">
      <path d={`M0 ${lampY(0)}Q200 36 400 ${lampY(400)}`} fill="none" stroke="var(--g-ink-2)" strokeWidth="2.5" />
      {push && !burst ? <path className="arm-feed" d={`M200 ${(a + b) / 2 - 8}V46`} strokeDashoffset={-roll * 90} /> : null}
      {LAMPS.map((x) => (
        <g key={x} transform={`translate(${x} ${lampY(x) + 12})`}>
          <circle r={14 + 9 * lit} fill="#ffc62e" opacity={0.35 * lit} />
          <circle r="10" stroke="#13233c" strokeWidth="2" fill={burst ? '#cfd8e3' : `color-mix(in srgb, ${glow > 1.07 ? '#ff9f1c' : '#ffd35c'} ${Math.round(lit * 100)}%, #dfe6ee)`} />
          {burst ? <path d="M-5 -6l4 5 -4 3 5 5" fill="none" stroke="#13233c" strokeWidth="2" /> : null}
        </g>
      ))}
      {burst ? <Smoke x={200} y={26} /> : null}

      {PEOPLE.slice(0, Math.round(load * 10)).map((x, i) => (
        <g key={x} transform={`translate(${x} ${i > 5 ? 254 : 270})`}>
          <path d="M-13 26q0 -16 13 -16t13 16z" fill={SHIRTS[i % 5]} stroke="#13233c" strokeWidth="2" />
          <circle r="10" fill="#ffe0bd" stroke="#13233c" strokeWidth="2" />
          <path d={lit > 0.8 ? 'M-4 -1v2M4 -1v2M-4 4q4 4 8 0' : 'M-4 -1v2M4 -1v2M-4 6h8'} fill="none" stroke="#13233c" strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}

      <path d={`M${LEFT} ${TOP}V${BOTTOM}M${RIGHT} ${TOP}V${BOTTOM}`} stroke="var(--g-border-2)" strokeWidth="5" />
      <path className="arm-bus" d="M50 70H350" />
      <path d="M50 220H350" stroke="var(--g-ink-2)" strokeWidth="5" strokeLinecap="round" />
      <path className="arm-tap" d={`M${LEFT} 70V${TOP}M${RIGHT} 70V${TOP}`} />
      <path d={`M${LEFT} ${BOTTOM}V220M${RIGHT} ${BOTTOM}V220`} stroke="var(--g-ink-2)" strokeWidth="5" />
      <text className="arm-note is-bus" x="50" y="63">
        母线 {vbus.toFixed(0)} V
      </text>

      <path d={`M172 250Q120 ${250 - (250 - a) * 0.2} ${LEFT} ${a}M228 250Q280 ${250 - (250 - b) * 0.2} ${RIGHT} ${b}`} fill="none" stroke="#13233c" strokeWidth="13" strokeLinecap="round" />
      <path d={`M172 250Q120 ${250 - (250 - a) * 0.2} ${LEFT} ${a}M228 250Q280 ${250 - (250 - b) * 0.2} ${RIGHT} ${b}`} fill="none" stroke="#a9bcd4" strokeWidth="8" strokeLinecap="round" />
      <path d="M200 216v-10" stroke="#13233c" strokeWidth="4" />
      <rect x="158" y="214" width="84" height="66" rx="18" fill={mood === 'dead' ? '#8fa0b5' : '#8fc1ff'} stroke="#13233c" strokeWidth="3" />
      <Face mood={mood} x={200} y={240} />

      <path className={`arm-plank${push ? ' is-pushing' : ''}`} d={`M${LEFT} ${a - 5}L${RIGHT} ${b - 5}`} />
      {push
        ? [0, 1, 2].map((i) => {
            const k = (roll + i / 3) % 1
            const at = tilt > 0 ? k : 1 - k
            return <circle key={i} cx={LEFT + 22 + (RIGHT - LEFT - 44) * at} cy={a + (b - a) * (0.1 + 0.8 * at) - 17} r="7" fill="#ffc62e" stroke="#13233c" strokeWidth="2" />
          })
        : null}

      {[LEFT, RIGHT].map((x, i) => (
        <g key={x}>
          <Clamp x={x} y={TOP} shut={hands[i][2].held === 'top'} />
          <Clamp x={x} y={BOTTOM} shut={hands[i][2].held === 'bottom'} />
        </g>
      ))}
      {hands.map(([x, at, h]) => (
        <g key={x} transform={`translate(${x} ${at})`}>
          <circle r="12" fill={`color-mix(in srgb, #f97316 ${Math.round(Math.min(1, h.heat) * 100)}%, #ffffff)`} stroke="#13233c" strokeWidth="3" />
          {h.slam > 0.02 ? (
            <path className="arm-slam" d="M0 -30l7 14 15 -7 -7 15 14 8 -14 7 7 15 -15 -7 -7 14 -7 -14 -15 7 7 -15 -14 -7 14 -8 -7 -15 15 7z" transform={`scale(${0.5 + 0.7 * h.slam})`} />
          ) : null}
          {h.heat >= 0.95 ? <Smoke x={0} y={-22} /> : null}
        </g>
      ))}
    </svg>
  )
}
