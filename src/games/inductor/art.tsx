import { Face, type Mood } from '../how-smps-works/art'

/** The basket hangs at (x, y), so the trail comes out of it. */
export function Balloon({ x, y, flame, mood }: { x: number; y: number; flame: boolean; mood: Mood }) {
  const dead = mood === 'dead'
  return (
    <g transform={`translate(${x} ${y}) scale(0.62)`}>
      <path d="M-13 -14L-26 -50M13 -14L26 -50" stroke="var(--g-ink)" strokeWidth="3" />
      {flame ? <path d="M0 -24c-13 -8 -7 -20 0 -30c7 10 13 22 0 30z" fill="#ffc62e" stroke="#f97316" strokeWidth="3" /> : null}
      <path
        d="M-27 -48c-30 -26 -27 -72 27 -76c54 4 57 50 27 76z"
        fill={dead ? '#8fa0b5' : 'var(--g-fill)'}
        stroke="#13233c"
        strokeWidth="4"
      />
      <path d="M-9 -47c-14 -26 -12 -60 9 -77c21 17 23 51 9 77z" fill="#ffffff" opacity="0.38" />
      <Face mood={mood} x={0} y={-90} />
      <rect x="-15" y="-15" width="30" height="22" rx="5" fill="#d99a00" stroke="#13233c" strokeWidth="4" />
      {dead ? (
        <g className="g-smoke">
          <circle cx="-20" cy="-132" r="10" />
          <circle cx="4" cy="-144" r="13" />
        </g>
      ) : null}
    </g>
  )
}
