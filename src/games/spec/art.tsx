/** The ice-cream stall of level 11, in a drawing as large as `STALL`. */
import { useReducedMotion } from '../kit/hooks'

const INK = '#13233c'
export type Mood = 'calm' | 'happy' | 'shocked' | 'sad'
type Props = {
  time: number
  /** 0 to 1: how much of the cone has run down. */
  melt: number
  /** Heat leaving the supply, 0 to 1. */
  heat: number
  /** How hot the plug is, 0 to 1. */
  plug: number
  /** Share of full power that reaches the machine. */
  power: number
  /** People in the queue. */
  queue: number
  mood: Mood
  price: number
  coins: number
  night: boolean
  on: boolean
}

const Face = ({ mood }: { mood: Mood }) => (
  <g fill="none" strokeWidth="2.4">
    {mood === 'happy' ? (
      <path d="M-11 -5q3 -5 6 0M5 -5q3 -5 6 0" />
    ) : mood === 'shocked' ? (
      <>
        <circle cx="-8" cy="-5" r="4" fill="#ffffff" />
        <circle cx="8" cy="-5" r="4" fill="#ffffff" />
        <path d="M-8 -5v0.1M8 -5v0.1" strokeWidth="3.4" />
      </>
    ) : (
      <path d="M-8 -6v1.5M8 -6v1.5" strokeWidth="4" />
    )}
    {mood === 'sad' ? <path d="M-13 -12l6 -3M13 -12l-6 -3" /> : null}
  </g>
)

function Penguin({ x, y, mood, bob }: { x: number; y: number; mood: Mood; bob: number }) {
  const wings = mood === 'happy' ? 'M-24 8l-13 -17M24 8l13 -17' : mood === 'shocked' ? 'M-23 8l-14 -4M23 8l14 -4' : 'M-24 6l-7 20M24 6l7 20'
  return (
    <g transform={`translate(${x} ${y + bob})`} stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={wings} fill="none" strokeWidth="9" />
      <path d="M-26 44v-44a26 28 0 0 1 52 0v44z" fill="#2b3f5e" />
      <path d="M-17 44v-32q0 -10 -2 -14a9 10 0 0 1 19 -5a9 10 0 0 1 19 5q-2 4 -2 14v32z" fill="#ffffff" stroke="none" />
      <Face mood={mood} />
      <path d={mood === 'shocked' || mood === 'sad' ? 'M-5 4h10l-5 8z' : 'M-6 3h12l-6 6z'} fill="#f59e0b" strokeWidth="2" />
      <path d="M-20 -22q20 -12 40 0l2 -6q-3 -14 -22 -15q-19 1 -22 15z" fill="#ffffff" />
    </g>
  )
}

function Customer({ x, y, shade, cross }: { x: number; y: number; shade: string; cross: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth="2" strokeLinecap="round">
      <path d="M-9 26v-10a9 9 0 0 1 18 0v10z" fill={shade} />
      <circle r="8.5" fill="#ffe0c2" />
      <path d={cross ? 'M-4 -1l3 1.4M4 -1l-3 1.4M-3 5q3 -3 6 0' : 'M-3 -1v0.8M3 -1v0.8M-3 3q3 2.6 6 0'} fill="none" />
      <path d="M-9 -1c0 -12 18 -12 18 0c-5 0 -8 -2 -9 -4c-2 3 -5 4 -9 4z" fill={INK} strokeWidth="1" />
    </g>
  )
}

/** Stands on the supply's cabinet, so the heat reaches it. */
function Cone({ x, y, melt }: { x: number; y: number; melt: number }) {
  const h = 1 - melt * 0.72
  return (
    <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
      <path d="M-13 -30L0 0L13 -30z" fill="#f2b65a" />
      <path d="M-7 -30l10 16M7 -30l-10 16" fill="none" strokeWidth="1.2" />
      <g transform={`translate(0 -30) scale(${1 + melt * 0.25} ${h})`}>
        <circle cx="0" cy="-28" r="11" fill="#ff9dbb" />
        <circle cx="-7" cy="-11" r="12" fill="#fff3d6" />
        <circle cx="8" cy="-11" r="12" fill="#a8e0c8" />
      </g>
      {melt > 0.05 ? (
        <>
          <path d={`M-12 -30v${melt * 24}M2 -29v${melt * 30}M12 -30v${melt * 20}`} fill="none" stroke="#ff9dbb" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="0" cy="1" rx={melt * 32} ry={melt * 5} fill="#ff9dbb" strokeWidth="1.6" />
        </>
      ) : null}
    </g>
  )
}

const Coins = ({ x, y, n, tone }: { x: number; y: number; n: number; tone: string }) => (
  <g stroke={INK} strokeWidth="1.5">
    {Array.from({ length: n }, (_, i) => (
      <rect key={i} x={x - 13 + (i % 2)} y={y - 5 - i * 5} width="26" height="5" rx="2.2" fill={tone} />
    ))}
  </g>
)

export function Stall({ time: clock, melt, heat, plug, power, queue, mood, price, coins, night, on }: Props) {
  const time = useReducedMotion() ? 0 : clock
  const shake = on && power > 0.3 && time > 0 ? Math.sin(time * 40) * 0.7 : 0
  const waves = Math.round(1 + heat * 4)
  return (
    <g>
      <rect className="sp-ground" x="-400" y="158" width="1160" height="60" />
      {/* Wall socket, plug and cable. */}
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M26 112C26 152 44 150 78 146" fill="none" stroke={INK} strokeWidth="8" />
        <path d="M26 112C26 152 44 150 78 146" fill="none" stroke={plug > 0.25 ? '#f97316' : '#8fa0b5'} strokeWidth="4.4" />
        <rect x="6" y="72" width="40" height="42" rx="7" fill="#ffffff" stroke={INK} strokeWidth="2.4" />
        <rect x="14" y="82" width="24" height="24" rx="6" fill={plug > 0.25 ? '#f59e0b' : '#5b6d86'} stroke={INK} strokeWidth="2" />
        {plug > 0.35 ? <path className="g-heat" d="M16 64q-5 -6 0 -11t0 -10M27 64q-5 -6 0 -11t0 -10M38 64q-5 -6 0 -11t0 -10" style={{ strokeWidth: 3.4 }} opacity={Math.min(1, plug)} /> : null}
      </g>

      {/* The supply, with the cone on its cabinet. */}
      <g strokeLinejoin="round" stroke={INK} strokeWidth="2.4">
        <rect x="76" y="106" width="88" height="54" rx="7" fill="var(--g-fill)" />
        <circle cx="142" cy="133" r="15" fill="#ffffff" />
        <path d={`M0 0q4 -11 0 -12q-9 3 0 12q11 4 12 0q-3 -9 -12 0q-4 11 0 12q9 -3 0 -12q-11 -4 -12 0q3 9 12 0`} fill="#8fa0b5" strokeWidth="1.2" transform={`translate(142 133) rotate(${on ? time * 700 : 0})`} />
        <path d="M84 146h32M84 152h32" fill="none" strokeWidth="2" />
      </g>
      <text x="101" y="128" fontSize="15" fontWeight="700" textAnchor="middle" fill="#ffffff">3 kW</text>
      <g className="g-heat" style={{ strokeWidth: 3 }} opacity={0.35 + heat * 0.65}>
        {Array.from({ length: waves }, (_, i) => {
          const x = 84 + (i * 72) / Math.max(1, waves - 1 || 1)
          return Math.abs(x - 120) < 16 && waves > 1 ? null : <path key={i} d={`M${x} ${100 - ((time * 14 + i * 5) % 8)}q-5 -5 0 -10t0 -10`} />
        })}
      </g>
      <Cone x={120} y={105} melt={melt} />

      {/* Counter, machine, boss and queue. */}
      <path d="M164 146h20" stroke={INK} strokeWidth="6" />
      <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
        <Penguin x={256} y={86} mood={mood} bob={mood === 'happy' ? Math.sin(time * 9) * 2.5 : 0} />
        <g transform={`translate(${shake} 0)`}>
          <rect x="184" y="70" width="38" height="50" rx="6" fill="#ffffff" />
          <rect x="190" y="77" width="26" height="12" rx="3" fill={on ? (power > 0.985 ? '#22b45f' : power > 0.35 ? '#f59e0b' : '#c6d0dc') : '#c6d0dc'} strokeWidth="1.8" />
          <path d="M203 96v7M197 96h12" fill="none" />
        </g>
        <rect x="178" y="120" width="116" height="40" rx="4" fill="#ffd9e4" />
        <path d="M172 34h128l8 20H164z" fill="#ffffff" />
        {[0, 2, 4].map((i) => <path key={i} d={`M${172 + (i * 128) / 6} 34h${128 / 6}l${(i - 2) * 0.9 + 1.4} 20h-${144 / 6}z`} fill="#ff9dbb" strokeWidth="1.6" transform={`translate(0 0)`} />)}
        <path d="M169 54v66M303 54v106" fill="none" />
      </g>
      {queue > 0 ? Array.from({ length: queue }, (_, i) => <Customer key={i} x={322 + i * 24} y={130} shade={['#7fd4ff', '#ffc62e', '#a6e06a', '#c9b3ff'][i % 4]} cross={mood === 'sad'} />) : null}
      {night ? <path d="M330 20a14 14 0 1 0 14 18a12 12 0 0 1 -14 -18z" fill="#ffc62e" stroke={INK} strokeWidth="2" /> : null}
      {queue === 0 && !night && coins > 0 ? (
        <g>
          <text x="318" y="171" fontSize="10.5" fontWeight="700" textAnchor="middle" fill="var(--g-ink)">有</text>
          <text x="346" y="171" fontSize="10.5" fontWeight="700" textAnchor="middle" fill="var(--g-ink)">要</text>
          <Coins x={318} y={158} n={Math.max(1, Math.round(coins / 100))} tone="#ffc62e" />
          <Coins x={346} y={158} n={Math.max(1, Math.min(26, Math.round(price / 100)))} tone={price > coins ? '#f59e0b' : '#fff0b3'} />
        </g>
      ) : null}
    </g>
  )
}
