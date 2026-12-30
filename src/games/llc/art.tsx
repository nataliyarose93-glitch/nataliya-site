import { Face, mixHex, Smoke, type Mood } from '../how-smps-works/art'

type HikerProps = {
  x: number
  y: number
  mood: Mood
  /** 0 to 1: how hot the switch looks. */
  heat: number
  /** Changes as it walks. */
  stride: number
  /** Degrees, for the fall. */
  turn?: number
}

/** A power switch on two legs. Its feet stand at (x, y). */
export function Hiker({ x, y, mood, heat, stride, turn = 0 }: HikerProps) {
  const leg = 5 * Math.sin(stride)
  const dead = mood === 'dead'
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(0.9)`}>
      <path d={`M-9 -14L${-9 + leg} -1h-5M9 -14L${9 - leg} -1h-5`} fill="none" stroke="var(--g-ink)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-16 -53v-8M0 -53v-8M16 -53v-8" stroke="var(--g-ink)" strokeWidth="4" strokeLinecap="round" />
      <rect x="-27" y="-54" width="54" height="42" rx="11" fill={dead ? '#8fa0b5' : mixHex([90, 160, 255], [249, 115, 22], heat)} stroke="#13233c" strokeWidth="3" />
      <g transform="translate(0 -36) scale(0.82)">
        <Face mood={mood} x={0} y={0} />
      </g>
      {dead ? <Smoke x={0} y={-60} /> : null}
    </g>
  )
}

/** A fence at the edge of the allowed frequencies, standing on the ground at (x, y). */
export const Fence = ({ x, y, hit }: { x: number; y: number; hit: boolean }) => (
  <g className={`peak-fence${hit ? ' is-hit' : ''}`} transform={`translate(${x} ${y})`}>
    <path d="M-7 6v-66l5 -6 5 6v66zM-13 -44h22v9h-22zm0 24h22v9h-22z" />
  </g>
)

/** Server lights: more of them are on when more power is drawn. */
export function Servers({ load, ok }: { load: number; ok: boolean }) {
  const lit = Math.round(load * 8)
  return (
    <svg className="peak-servers" viewBox="0 0 92 30" aria-hidden="true">
      <rect x="1.5" y="1.5" width="89" height="27" rx="6" fill="#33475f" stroke="#13233c" strokeWidth="2.5" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={9 + i * 9.6} y="9" width="6" height="12" rx="2" fill={i < lit ? (ok ? '#3ddc84' : '#ffb020') : '#5b7089'} />
      ))}
    </svg>
  )
}
