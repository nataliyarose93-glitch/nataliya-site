import type { ReactNode } from 'react'
import { Face, mixHex, type Mood } from '../how-smps-works/art'
import { Battery, Capacitor, CircuitArt, Coil, Flow, Joints, Lit, No, Switch, Wires } from '../kit/parts'
import { AT, BOARD, CHIP, FLOWS, JOINTS, LOOPS, WIRES } from './board'
import { AMPS } from './physics'

type Props = {
  /** Which switch conducts. Undefined without power. */
  on?: boolean
  amps: number
  /** Moves the dots along, in dot spacings. */
  charge: number
  /** From 0 at a change-over of the switches to 1 when its heat has arrived in the chip. */
  drop?: number
  celsius: number
  limit?: number
  /** Relative size of the coil. */
  coil: number
  henries: number
  mood: Mood
  /** Symbols of a formula, on the parts they stand for. */
  marks?: ReactNode
}

/** The converter with the current where it flows at this moment. Geometry comes from `board.ts`. */
export function Circuit({ on, amps, charge, drop, celsius, limit, coil, henries, mood, marks }: Props) {
  const powered = on !== undefined
  const heat = Math.max(0, Math.min(1, (celsius - 48) / 24))
  const spare = amps - AMPS
  const [ux, uy] = AT.upper
  const falling = drop !== undefined && drop < 1
  return (
    <CircuitArt
      {...BOARD}
      state={!powered ? undefined : on ? 'on' : 'off'}
      label={
        !powered ? '还没通电的电路：电池、上管、下管、线圈、电容和小灯'
        : on ? `上管接通，电流从电池经过线圈到小灯，${amps.toFixed(1)} 安，正在升高`
        : `上管断开，下管接通，电流不经过电池，绕着小圈走，${amps.toFixed(1)} 安，正在降低`
      }
    >
      <rect className="pwm-chip" {...CHIP} rx="14" fill={mixHex([255, 255, 255], [255, 158, 66], heat)} />
      <Wires wires={WIRES} />
      {powered ? (
        <>
          <Lit path={on ? LOOPS.on : LOOPS.off} />
          <Flow path={on ? FLOWS.on : FLOWS.off} amps={amps} width={3.5 + 4 * Math.abs(amps)} moved={charge} />
          {/* The capacitor takes what the coil gives too much and returns it, so the lamp's current stays the same. */}
          <Flow path={FLOWS.capacitor} amps={spare} width={8 * Math.abs(spare)} moved={charge} />
          <Flow path={FLOWS.load} amps={AMPS} width={3.5 + 4 * AMPS} moved={charge} />
        </>
      ) : null}
      <Joints at={JOINTS} />

      <Battery at={AT.battery} />
      <text className="c-text" x={AT.battery[0] - 18} y="42">12 V</text>
      <Capacitor at={AT.capacitor} />
      <text className="c-text" x={AT.capacitor[0] - 20} y={AT.capacitor[1] + 24} textAnchor="end">电容</text>

      <Coil at={AT.coil} size={coil} />
      <text className="c-text" x={AT.coil[0] + 9} y={AT.coil[1] + 23} textAnchor="middle">线圈 {(henries * 1e6).toFixed(0)} µH</text>
      {powered ? (
        <text className="pwm-amps" x={AT.coil[0] + 9} y={AT.coil[1] + 44} textAnchor="middle">
          {amps.toFixed(1)} A {on ? '↗' : '↘'}
        </text>
      ) : null}
      <No at={[AT.coil[0] - 48 + 9, AT.coil[1] + 18.5]} n={2} />

      <Switch at={AT.upper} closed={on === true} tone="on" />
      <text className="c-text is-chip" x={ux + 6} y="32" textAnchor="middle">上管</text>
      <No at={[ux - 20, 27.5]} n={1} />
      <Switch at={AT.lower} closed={on === false} tone="off" upright />
      <text className="c-text is-chip" x={AT.lower[0] + 7} y={AT.lower[1] + 34} textAnchor="start">下管</text>

      <No at={[70, 105]} n={3} />
      <text className="pwm-celsius" x="112" y="112" textAnchor="middle">{celsius.toFixed(0)} °C</text>
      {limit ? <text className="c-text is-chip is-small" x="104" y="132" textAnchor="middle">本例最多 {limit} °C</text> : null}

      {/* The same orange spike as on the waveform. It stays, so that there is time to read it, and lights up at a change-over. */}
      {powered ? (
        <g className="pwm-heat" transform={`translate(${ux - 45} ${uy + 10})`}>
          {falling ? <rect width="98" height="20" rx="10" opacity={1 - drop} /> : null}
          <path d="M8 16V4L14 16z" />
          <text x="19" y="14.5">切换：热一下</text>
        </g>
      ) : null}

      <g className={`pwm-lamp${powered ? ' is-lit' : ''}`} transform={`translate(${AT.load.join(' ')})`}>
        <circle r="24" />
        <g transform="scale(0.72)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
      {marks}
    </CircuitArt>
  )
}
