import type { Point } from '../kit/board'
import { Battery, Capacitor, CircuitArt, Coil, Flow, Joints, Lit, No, Switch, Wires } from '../kit/parts'
import { BulbArt, EggArt, mixHex, type Mood } from './art'
import { AT, BOARD, JOINTS, LINEAR_AT, LINEAR_BOARD, LINEAR_LOOP, LINEAR_WIRES, LOOPS, PINS, WIRES } from './board'
import { lampAmps, RATED } from './level'

/** Relative to its rated voltage. `popped` lasts, so the lamp does not heal when the voltage drops. */
const moodOf = (volts: number, rated: number, popped?: boolean): Mood =>
  popped ? 'dead' : volts > rated * 1.12 ? 'worried' : volts < rated * 0.85 ? 'sleepy' : 'happy'

export type Lamp = {
  rated: number
  volts: number
  popped?: boolean
  /** 0 to 1, how long it has been lit well. */
  ring?: number
  /** Nobody has seen yet what it does. */
  unknown?: boolean
}

const dotWidth = (amps: number) => 3.5 + 3.2 * amps

/** The bottom of its base stands on the wires at `at`. */
function LampAt({ at: [x, y], size, lamp }: { at: Point; size: number; lamp: Lamp }) {
  return (
    <g transform={`translate(${x - 100 * size} ${y - 158 * size}) scale(${size})`}>
      <BulbArt
        glow={(lamp.volts / lamp.rated) ** 2}
        mood={moodOf(lamp.volts, lamp.rated, lamp.popped)}
        ring={lamp.ring}
        unknown={lamp.unknown}
        label={`${lamp.rated} V`}
      />
    </g>
  )
}

const EggAt = ({ at: [x, y], celsius }: { at: Point; celsius: number }) => (
  <g transform={`translate(${x - 34} ${y - 46}) scale(0.425)`}>
    <EggArt celsius={celsius} />
  </g>
)

type SwitchingProps = {
  /** Whether the switch conducts. Undefined without power. */
  on?: boolean
  vin: number
  lamp: Lamp
  /** Moves the dots along, in dot spacings. */
  charge: number
  /** Which way the battery's voltage is going. */
  trend?: number
  /** With an egg on the switch, and the name of the supply. */
  celsius?: number
}

/** The switching supply with the average current where it flows at this moment. Geometry comes from `board.ts`. */
export function SwitchingCircuit({ on, vin, lamp, charge, trend = 0, celsius }: SwitchingProps) {
  const powered = on !== undefined
  const amps = lampAmps(lamp.volts)
  const flows = powered && !lamp.unknown && amps > 0.02 && !lamp.popped
  const path = on ? LOOPS.on : LOOPS.off
  const [nx, ny] = [PINS.lower[0][0], AT.upper[1]]
  const egg = celsius !== undefined
  return (
    <CircuitArt
      {...BOARD}
      top={egg ? 0 : 18}
      state={!powered ? undefined : on ? 'on' : 'off'}
      label={
        !powered ? '还没通电的电路：电池、开关、它的搭档、线圈、电容和小灯'
        : lamp.unknown ? `开关${on ? '接通' : '断开'}，灯会怎样还不知道`
        : on ? `开关接通，电流从电池经过开关和线圈到小灯，灯上 ${lamp.volts.toFixed(1)} 伏`
        : `开关断开，搭档接通，电流不经过电池，线圈接着给小灯送电，灯上 ${lamp.volts.toFixed(1)} 伏`
      }
    >
      <Wires wires={WIRES} />
      {flows ? (
        <>
          <Lit path={path} />
          <Flow path={path} amps={amps} width={dotWidth(amps)} moved={charge} />
        </>
      ) : null}
      <Joints at={JOINTS} />

      <Battery at={AT.battery} />
      <text className="c-text" x={AT.battery[0] - 20} y={AT.upper[1] - 11}>{vin.toFixed(vin % 1 ? 1 : 0)} V{trend > 0 ? ' ↗' : trend < 0 ? ' ↘' : ''}</text>

      <g className="smps-later">
        <Capacitor at={AT.capacitor} />
        <Coil at={AT.coil} size={1.1} />
        <text className="c-text" x={AT.coil[0]} y={AT.coil[1] + 21} textAnchor="middle">线圈</text>
        <text className="c-text is-small" x={AT.coil[0]} y={AT.coil[1] + 36} textAnchor="middle">第 3 关讲</text>
        <text className="c-text" x={AT.capacitor[0] - 20} y={AT.capacitor[1] + 15} textAnchor="end">电容</text>
        <text className="c-text is-small" x={AT.capacitor[0] - 20} y={AT.capacitor[1] + 30} textAnchor="end">第 2 关讲</text>
      </g>

      <Switch at={AT.upper} closed={on === true} tone="on" />
      <text className="c-text" x={AT.upper[0]} y={AT.upper[1] + 23} textAnchor="middle">开关</text>
      <Switch at={AT.lower} closed={on === false} tone="off" upright />
      <text className="c-text is-small" x={AT.lower[0] - 14} y={AT.lower[1] + 5} textAnchor="end">搭档</text>

      <No at={[nx, ny - 18]} n={1} />
      {egg ? (
        <>
          <EggAt at={AT.upper} celsius={celsius} />
          <No at={[AT.upper[0] - 43, 26]} n={4} />
          <text className="c-text" x={nx + 20} y="20">你的开关电源</text>
          <text className="smps-celsius" x={nx + 20} y="41">{celsius.toFixed(0)} °C</text>
        </>
      ) : powered && !lamp.unknown ? (
        <text className="smps-node" x={nx - 12} y={ny - 13} textAnchor="end">{on ? `${vin.toFixed(0)} V` : '0 V'}</text>
      ) : null}

      <LampAt at={AT.load} size={0.62} lamp={lamp} />
      {egg ? <No at={[AT.load[0] - 34, 60]} n={2} /> : (
        <>
          <No at={[AT.load[0] - 26, 34]} n={2} />
          <text className="smps-volts" x={AT.load[0] - 13} y="40">{lamp.unknown || !powered ? '? V' : `${lamp.volts.toFixed(1)} V`}</text>
        </>
      )}
    </CircuitArt>
  )
}

/** The old way: one transistor that stays half open and holds back what is too much. */
export function LinearCircuit({ powered, vin, charge, celsius, watts }: { powered: boolean; vin: number; charge: number; celsius: number; watts: number }) {
  const amps = lampAmps(RATED)
  const [x, y] = LINEAR_AT.pass
  return (
    <CircuitArt
      {...LINEAR_BOARD}
      state={powered ? 'on' : undefined}
      label={powered ? `老式电源：电流一直流，管子扛着多出来的 ${vin - RATED} 伏，${celsius.toFixed(0)} 度` : '还没通电的老式电源：电池、扛电压的管子和小灯'}
    >
      <Wires wires={LINEAR_WIRES} />
      {powered ? (
        <>
          <Lit path={LINEAR_LOOP} />
          <Flow path={LINEAR_LOOP} amps={amps} width={dotWidth(amps)} moved={charge} />
        </>
      ) : null}
      <Battery at={LINEAR_AT.battery} height={40} />
      <text className="c-text" x={LINEAR_AT.battery[0] - 20} y={y - 11}>{vin} V</text>
      <rect className="smps-pass" x={x - 34} y={y - 11} width="68" height="22" rx="6" fill={mixHex([255, 255, 255], [255, 158, 66], (celsius - 25) / 60)} />
      <text className="c-text is-chip is-small" x={x} y={y + 4.5} textAnchor="middle">{powered ? `扛着 ${vin - RATED} V` : '管子'}</text>
      <text className="c-text is-small" x={x} y={y + 30} textAnchor="middle">{powered ? `${vin - RATED} V × ${amps} A = ${watts.toFixed(0)} W 热` : ' '}</text>
      <EggAt at={[x, y - 9]} celsius={celsius} />
      <No at={[x - 43, 26]} n={3} />
      <text className="c-text" x={x + 42} y="20">老式电源</text>
      <text className="smps-celsius" x={x + 42} y="41">{celsius.toFixed(0)} °C</text>
      <LampAt at={LINEAR_AT.load} size={0.42} lamp={{ rated: RATED, volts: powered ? RATED : 0 }} />
    </CircuitArt>
  )
}
