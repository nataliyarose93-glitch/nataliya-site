import { Face, Smoke, type Mood } from '../how-smps-works/art'

type Props = {
  /** Degrees; positive is downhill to the right. */
  slope: number
  /** Distance ridden, in drawing units. Moves the scenery. */
  way: number
  /** Turns of the pedals. */
  turns: number
  /** Turns ratio, 1 : 1 parts of the gear. */
  ratio: number
  /** Resonant capacitor as a share of 100 nF: the wheel size. */
  wheel: number
  /** 0 to 1: how strong the helper motor is. */
  help: number
  mood: Mood
  sweat: boolean
  blown: boolean
  night: boolean
}

const HUB = 188
const GROUND = 196

/** The controller chip on a bicycle. Speed is the output voltage, cadence the switching frequency. */
export function Ride({ slope, way, turns, ratio, wheel, help, mood, sweat, blown, night }: Props) {
  const r = 27 * wheel ** 0.35
  const back = HUB - 36
  const front = HUB + 40
  const axle = GROUND - r
  const crank = { x: HUB, y: axle + 2 }
  const ring = 5 + ratio * 0.9
  const angle = turns * 2 * Math.PI
  const pedal = (side: number) => ({ x: crank.x + side * 13 * Math.cos(angle), y: crank.y + side * 13 * Math.sin(angle) })
  const seat = { x: HUB - 12, y: axle - 42 }
  const leg = (side: number) => {
    const p = pedal(side)
    return `M${seat.x + 6} ${seat.y - 4}Q${(seat.x + p.x) / 2 + 20} ${(seat.y + p.y) / 2 - 4} ${p.x} ${p.y}`
  }
  const spokes = (x: number) => {
    const a = (way / r) % (2 * Math.PI)
    return [0, 1, 2].map((i) => {
      const k = a + (i * Math.PI) / 3
      const dx = Math.cos(k) * (r - 3)
      const dy = Math.sin(k) * (r - 3)
      return <path key={i} d={`M${x - dx} ${axle - dy}L${x + dx} ${axle + dy}`} stroke="#13233c" strokeWidth="1.5" />
    })
  }
  return (
    <svg className="g-art ride-art" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {night ? (
        <path d="M342 46a20 20 0 1 0 14 34a24 24 0 0 1 -14 -34z" fill="#ffd35c" stroke="#13233c" strokeWidth="2" />
      ) : (
        <circle cx="342" cy="62" r="19" fill="#ffc62e" stroke="#13233c" strokeWidth="2" />
      )}
      <g transform={`rotate(${slope} ${HUB} ${GROUND})`}>
        <rect x="-300" y={GROUND} width="1100" height="400" className="ride-ground" />
        <path d={`M-300 ${GROUND}H800`} stroke="var(--g-ink-2)" strokeWidth="4" />
        {Array.from({ length: 6 }, (_, i) => {
          const x = ((((i * 150 - way) % 900) + 900) % 900) - 220
          return i % 2 ? (
            <g key={i} transform={`translate(${x} ${GROUND})`}>
              <path d="M0 0v-26" stroke="#8a6a45" strokeWidth="6" />
              <circle cy="-42" r="21" fill="#7ccf9a" stroke="#2c7a4b" strokeWidth="2.5" />
            </g>
          ) : (
            <path key={i} d={`M${x} ${GROUND}v-62h16`} fill="none" stroke="var(--g-ink-2)" strokeWidth="4" strokeLinecap="round" />
          )
        })}

        <path className="ride-leg is-far" d={leg(-1)} />
        {[back, front].map((x) => (
          <g key={x}>
            {spokes(x)}
            <circle cx={x} cy={axle} r={r - 2} fill="none" stroke="#13233c" strokeWidth="5" />
          </g>
        ))}
        <path d={`M${back} ${axle}L${crank.x} ${crank.y}L${front - 9} ${axle - 34}L${seat.x} ${seat.y + 8}L${back} ${axle}M${crank.x} ${crank.y}L${seat.x - 2} ${seat.y + 4}M${front} ${axle}L${front - 12} ${axle - 46}h-12`} fill="none" stroke="#0f766e" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={back} cy={axle} r={5 + 7 * help} fill="#ffc62e" stroke="#13233c" strokeWidth="2.5" />
        <circle cx={crank.x} cy={crank.y} r={ring} fill="#ffffff" stroke="#13233c" strokeWidth="3" strokeDasharray="3 2" />
        <path d={`M${pedal(-1).x} ${pedal(-1).y}L${pedal(1).x} ${pedal(1).y}`} stroke="#13233c" strokeWidth="4" strokeLinecap="round" />
        <g>
          <path d={`M${seat.x + 24} ${seat.y - 26}L${front - 22} ${axle - 47}`} stroke="#13233c" strokeWidth="6" strokeLinecap="round" />
          <path d={`M${seat.x - 26} ${seat.y - 48}h-7M${seat.x - 26} ${seat.y - 33}h-7M${seat.x - 26} ${seat.y - 18}h-7`} stroke="#13233c" strokeWidth="4" strokeLinecap="round" />
          <rect x={seat.x - 26} y={seat.y - 58} width="54" height="52" rx="12" fill={blown ? '#8fa0b5' : sweat ? '#ffb27a' : '#8fc1ff'} stroke="#13233c" strokeWidth="3" />
          <g transform={`translate(${seat.x + 1} ${seat.y - 38}) scale(0.82)`}>
            <Face mood={mood} x={0} y={0} />
          </g>
          {sweat ? <path d={`M${seat.x - 34} ${seat.y - 60}q-7 10 0 13q7 -3 0 -13M${seat.x + 38} ${seat.y - 64}q-7 10 0 13q7 -3 0 -13`} fill="#7cc8f5" stroke="#13233c" strokeWidth="1.5" /> : null}
          {blown ? <Smoke x={seat.x} y={seat.y - 66} /> : null}
        </g>
        <path className="ride-leg" d={leg(1)} />
      </g>
    </svg>
  )
}
