import { Face, Smoke, type Mood } from '../how-smps-works/art'

/** Drawings for level 5, in plot pixels. The sea surface is the input voltage and height is voltage. */

export type Rig = 'dive' | 'fly' | 'drill'

const INK = '#13233c'

/** The player's boat. It grows a propeller, wings or a drill to match the way its parts are wired. */
export function Craft({ x, y, rig, mood, turn, size = 1, smoke }: {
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

export type Animal = 'octopus' | 'gull' | 'plane' | 'fish' | 'whale' | 'kite'

export const ANIMAL_NAMES: Record<Animal, string> = {
  octopus: '章鱼', gull: '海鸥', plane: '飞机', fish: '小鱼', whale: '鲸鱼', kite: '风筝',
}

const Eye = ({ x, y, r = 3 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill={INK} stroke="none" />

export function Creature({ kind, x, y, time, size = 1 }: { kind: Animal; x: number; y: number; time: number; size?: number }) {
  const flap = Math.sin(time * 6)
  const body = {
    octopus: (
      <>
        <path d={`M-14 8q-6 14 -12 ${10 + flap * 3}M-5 10q-3 12 -4 ${14 - flap * 3}M5 10q3 12 4 ${14 + flap * 3}M14 8q6 14 12 ${10 - flap * 3}`} fill="none" strokeWidth="6" stroke="#e8618c" strokeLinecap="round" />
        <path d="M-19 8c-6 -34 44 -34 38 0c-6 7 -32 7 -38 0z" fill="#ff8fb1" />
        <Eye x={-7} y={-3} />
        <Eye x={7} y={-3} />
        <path d="M-4 4q4 4 8 0" fill="none" />
      </>
    ),
    gull: (
      <>
        <path d={`M-4 -2q-14 ${-14 - flap * 9} -30 ${-6 - flap * 7}q14 0 22 13zM8 -2q14 ${-14 - flap * 9} 30 ${-6 - flap * 7}q-14 0 -22 13z`} fill="#ffffff" />
        <ellipse cx="2" cy="2" rx="16" ry="10" fill="#ffffff" />
        <path d="M17 1l11 3l-11 3z" fill="#f59e0b" />
        <Eye x={10} y={-1} />
      </>
    ),
    plane: (
      <>
        <path d="M-30 -14l8 14h-8z" fill="#8b5cf6" />
        <rect x="-32" y="-8" width="62" height="17" rx="8.5" fill="#ffffff" />
        <path d="M-6 3l-16 16h11l18 -16z" fill="#8b5cf6" />
        <path d="M-14 0h2m6 0h2m6 0h2m6 0h2" strokeWidth="4" />
      </>
    ),
    fish: (
      <>
        <path d={`M-14 0l-13 ${-9 + flap * 2}v18z`} fill="#f97316" />
        <ellipse cx="2" cy="0" rx="19" ry="12" fill="#ffa24d" />
        <path d="M0 -11q-6 11 0 22" fill="none" stroke="#ffffff" />
        <Eye x={11} y={-3} />
      </>
    ),
    whale: (
      <>
        <path d={`M-30 0q-14 ${-4 + flap * 3} -17 -15q10 0 14 6q3 -8 13 -9q-1 12 -10 18z`} fill="#4f7fd6" />
        <path d="M-32 0c2 -26 62 -28 66 2c0 20 -58 22 -66 -2z" fill="#6b9bf0" />
        <path d="M-6 13c14 4 34 2 39 -8c-10 4 -28 6 -39 8z" fill="#ffffff" />
        <Eye x={20} y={-3} />
      </>
    ),
    kite: (
      <>
        <path d={`M0 24q${8 + flap * 5} 12 0 24t0 14`} fill="none" />
        <path d="M0 -24l19 22l-19 26l-19 -26z" fill="#ff8fb1" />
        <path d="M0 -24v48M-19 -2h38" fill="none" strokeWidth="2" />
      </>
    ),
  }[kind]
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
      {body}
    </g>
  )
}

/** A lamp on a rock. High water covers it, low water leaves it dry. */
export function ReefLamp({ x, lamp, floor, lit, flicker }: { x: number; lamp: number; floor: number; lit: boolean; flicker: boolean }) {
  const glow = lit ? 1 : flicker ? 0.35 : 0
  return (
    <g>
      <circle cx={x} cy={lamp} r="58" fill="#ffd35c" opacity={glow * 0.3} />
      <circle cx={x} cy={lamp} r="36" fill="#ffd35c" opacity={glow * 0.5} />
      <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
        <path d={`M${x - 11} ${lamp + 15}L${x - 17} ${floor}h34L${x + 11} ${lamp + 15}z`} fill="#ffffff" />
        <path d={`M${x - 13} ${lamp + (floor - lamp) * 0.45}h26l2 ${(floor - lamp) * 0.2}h-30z`} fill="#f97316" stroke="none" />
        <path d={`M${x - 40} ${floor + 4}q12 -22 30 -18q22 -12 48 18z`} fill="#8fa0b5" />
        <rect x={x - 15} y={lamp - 14} width="30" height="29" rx="8" fill={lit ? '#ffd35c' : '#cfd8e3'} />
        <path d={`M${x - 18} ${lamp - 14}l18 -13l18 13z`} fill="#f97316" />
      </g>
      <g className="g-face" transform={`translate(${x} ${lamp}) scale(0.62)`}>
        <Face mood={lit ? 'happy' : flicker ? 'worried' : 'sleepy'} x={0} y={-4} />
      </g>
    </g>
  )
}
