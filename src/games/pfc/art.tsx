/** Drawings for level 6, in plot pixels. A toy, not a circuit. */
import { useReducedMotion } from '../kit/hooks'

const INK = '#13233c'
const BULBS = ['#ffc62e', '#ff8fb1', '#7fd4ff', '#a6e06a']

/** A string of bulbs. `glow` runs from 0 to 1. */
export function Bulbs({ width, y, glow }: { width: number; y: number; glow: number }) {
  const n = Math.max(6, Math.round(width / 52))
  const gap = width / n
  return (
    <g>
      <path className="pfc-string" d={`M0 ${y}${Array.from({ length: n }, () => `q${gap / 2} 12 ${gap} 0`).join('')}`} />
      {Array.from({ length: n }, (_, i) => {
        const x = gap * (i + 0.5)
        const lit = glow * 1.15 > (((i * 5) % n) / n) * 0.7 ? Math.min(1, glow) : 0
        return (
          <g key={i}>
            <circle cx={x} cy={y + 15} r="17" fill={BULBS[i % 4]} opacity={lit * 0.35} />
            <circle cx={x} cy={y + 15} r="7.5" fill={lit > 0.1 ? BULBS[i % 4] : '#c6d0dc'} stroke={INK} strokeWidth="2" />
          </g>
        )
      })}
    </g>
  )
}

/** The breaker in front of the socket. `heat` runs from 0 to 1. */
export function Breaker({ x, y, heat, off }: { x: number; y: number; heat: number; off: boolean }) {
  const still = useReducedMotion()
  const shake = !still && heat > 0.35 && !off ? Math.sin(heat * 90) * 1.6 : 0
  return (
    <g transform={`translate(${x + shake} ${y})`}>
      <rect x="-19" y="-24" width="38" height="50" rx="7" fill="#ffffff" stroke={INK} strokeWidth="2.5" />
      <rect x="-13" y={20 - heat * 38} width="26" height={heat * 38} rx="3" fill="#f59e0b" />
      <rect x="-7" y={off ? 1 : -16} width="14" height="17" rx="3" fill={off ? '#8fa0b5' : '#22b45f'} stroke={INK} strokeWidth="2.5" />
      {heat > 0.3 || off ? (
        <path className="g-smoke" d="M-6 -30q-7 -7 0 -13t0 -12M7 -30q-7 -7 0 -13t0 -12" style={{ fill: 'none' }} stroke="#7f93ab" strokeWidth="4" strokeLinecap="round" />
      ) : null}
    </g>
  )
}

export type Mood = 'happy' | 'worried' | 'dark'

/** The singer on the lift. `y` is where the feet stand, `floor` where the lift stands. */
export function Singer({ x, y, floor, mood, time, size }: { x: number; y: number; floor: number; mood: Mood; time: number; size: number }) {
  const sway = mood === 'happy' ? Math.sin(time * 6) * 5 : mood === 'worried' ? Math.sin(time * 22) * 1.6 : 0
  const legs = 3
  const rung = Math.max(1, floor - y - 7) / legs
  return (
    <g>
      <path
        className="pfc-lift"
        d={Array.from({ length: legs }, (_, i) => {
          const top = y + 7 + i * rung
          return `M${x - 16} ${top}L${x + 16} ${top + rung}M${x + 16} ${top}L${x - 16} ${top + rung}`
        }).join('')}
      />
      <rect x={x - 25} y={y} width="50" height="8" rx="3" fill="#ffc62e" stroke={INK} strokeWidth="2.5" />
      <g transform={`translate(${x} ${y}) scale(${size}) rotate(${sway})`} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M-6 0v-10M6 0v-10" fill="none" strokeWidth="5" />
        <path d="M-12 -9l4 -19h16l4 19z" fill={mood === 'dark' ? '#8fa0b5' : 'var(--g-fill)'} />
        <path d={mood === 'happy' ? 'M-8 -25l-12 -11M8 -25l9 -8' : 'M-8 -25l-9 9M8 -25l9 -8'} fill="none" strokeWidth="4" />
        <circle cx="0" cy="-38" r="12.5" fill={mood === 'dark' ? '#cfd8e3' : '#ffe0c2'} />
        <path d="M-13 -40c0 -17 26 -17 26 0c-7 -1 -11 -4 -13 -7c-3 4 -7 6 -13 7z" fill={INK} />
        <path d="M17 -33l-7 5" fill="none" strokeWidth="4.5" />
        <g fill="none" strokeWidth="2.4">
          {mood === 'happy' ? <path d="M-7 -37q2.5 -4 5 0M2 -37q2.5 -4 5 0" /> : mood === 'worried' ? <path d="M-5 -38v1M5 -38v1" strokeWidth="3.4" /> : <path d="M-7 -38l4 3m0 -3l-4 3M3 -38l4 3m0 -3l-4 3" />}
          {mood === 'happy' ? <ellipse cx="1" cy="-31" rx="3" ry="2.6" fill={INK} stroke="none" /> : <path d="M-3 -30q3 -3 6 0" />}
        </g>
      </g>
    </g>
  )
}
