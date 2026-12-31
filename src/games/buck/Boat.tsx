import { Face, Smoke, type Mood } from '../how-smps-works/art'

/** Below the input voltage, above it, or below zero. */
export type Rig = 'dive' | 'fly' | 'drill'

const INK = '#13233c'

/** Marks the output on its waveform. The sea surface is the input voltage, and height is voltage. */
export function Boat({ x, y, rig, mood, turn, size = 1, smoke }: {
  x: number; y: number; rig: Rig; mood: Mood
  /** Seconds, turns the propeller. */
  turn: number
  size?: number
  smoke?: boolean
}) {
  const blade = 13 * Math.abs(Math.cos(turn * 14))
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} stroke={INK} strokeWidth="3" strokeLinejoin="round">
      {rig === 'fly' ? (
        <>
          <path d="M0 -20v-14" />
          <ellipse cx="0" cy="-35" rx={12 + blade * 2} ry="4" fill="#cbd6e2" />
          <path d="M-8 6l-26 14h20l16 -10z" fill="#ffffff" />
        </>
      ) : (
        <path d="M-6 -19v-13h11" fill="none" strokeWidth="5" strokeLinecap="round" />
      )}
      {rig === 'drill' ? (
        <path d={`M-13 18h26l-13 24zM-8 ${26 + ((turn * 20) % 5)}h14`} fill="#b7c4d3" />
      ) : (
        <>
          <path d="M-36 0h-9" />
          <ellipse cx="-46" cy="0" rx="4" ry={rig === 'dive' ? 3 + blade : 12} fill="#cbd6e2" />
        </>
      )}
      <rect x="-37" y="-21" width="74" height="42" rx="21" fill={mood === 'dead' ? '#8fa0b5' : '#ffc62e'} />
      <g transform="translate(6 -5) scale(0.86)" strokeWidth="3.5">
        <Face mood={mood} x={0} y={0} />
      </g>
      {smoke ? (
        <g stroke="none">
          <Smoke x={0} y={-34} />
        </g>
      ) : null}
    </g>
  )
}
