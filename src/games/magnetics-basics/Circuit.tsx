import { Face, mixHex, Smoke, type Mood } from '../how-smps-works/art'
import { Battery, Capacitor, CircuitArt, Flow, Joints, Lit, No, Switch, Wires } from '../kit/parts'
import { Load } from './art'
import { AT, BOARD, CORE_BOX, CRANE, FLOWS, JOINTS, LOOPS, WIRES } from './board'
import { CARGO_NAMES, SAFE_FILL, type Cargo } from './level'

const INK = '#13233c'

/** Turns that lie side by side before the next layer starts. */
const PER_LAYER = 20
/** How tall each load is in `art.tsx`, from the hook to the ground. */
const TALL: Record<Cargo, number> = { melon: 46, piano: 59, car: 55, fridge: 62 }
const LOAD_SIZE = 0.55
/** How far a load rises, in drawing units. */
const RISE = 62

/** One formula for every path, so that a larger current never has smaller dots. `share` is of the limit. */
const dotWidth = (share: number) => Math.min(11.5, 9 * Math.sqrt(Math.abs(share)))

/** Turns round the top bar, in line with the wire. */
function Winding({ turns }: { turns: number }) {
  const [x, y] = AT.coil
  const reach = CORE_BOX.leg / 2
  return Array.from({ length: Math.ceil(turns / PER_LAYER) }, (_, layer) => {
    const here = Math.min(PER_LAYER, turns - layer * PER_LAYER)
    const pitch = Math.min(5.5, 58 / Math.max(1, here - 1), 58 / (PER_LAYER - 1) + (layer ? 0 : 9))
    const out = reach + 5 + layer * 5
    return Array.from({ length: here }, (_, i) => {
      const at = x + (i - (here - 1) / 2) * pitch
      return <path key={`${layer}-${i}`} className="winch-wire" d={`M${at + 1} ${y - out}L${at - 1} ${y + out}`} />
    })
  })
}

/** The core and its field at this moment. The gap is drawn wider than it is. */
function Core({ gap, fill }: { gap: number; fill: number }) {
  const { x, y, width, height, leg } = CORE_BOX
  const [right, low, middle] = [x + width, y + height, x + width / 2]
  const cut = gap > 0 ? 4 + gap * 14 : 0
  const [a, b] = [middle - cut / 2, middle + cut / 2]
  const full = Math.max(0, Math.min(1, (fill - SAFE_FILL) / 0.2))
  const lines = Math.max(0, Math.min(5, Math.abs(fill) * 5))
  return (
    <>
      <path
        fill={mixHex([157, 172, 192], [245, 158, 11], full)}
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
        fillRule="evenodd"
        d={
          gap > 0
            ? `M${a} ${low}H${x}V${y}H${right}V${low}H${b}V${low - leg}H${right - leg}V${y + leg}H${x + leg}V${low - leg}H${a}Z`
            : `M${x} ${y}H${right}V${low}H${x}ZM${x + leg} ${y + leg}H${right - leg}V${low - leg}H${x + leg}Z`
        }
      />
      {gap > 0 ? (
        <>
          <rect x={a} y={low - leg} width={cut} height={leg} fill="#ffc62e" opacity={0.25 + 0.75 * Math.min(1, Math.abs(fill))} />
          <path className="winch-spread" d={`M${a} ${low - leg}q${cut / 2} -8 ${cut} 0M${a} ${low}q${cut / 2} 8 ${cut} 0`} />
        </>
      ) : null}
      {/* Field lines fill the core from the inside. Once it is full they spill into the air. */}
      <g className="winch-flux">
        {Array.from({ length: 5 }, (_, i) => {
          const d = leg - 5 - i * 4.5
          return <rect key={i} x={x + d} y={y + d} width={width - 2 * d} height={height - 2 * d} rx="5" opacity={Math.max(0, Math.min(1, lines - i))} />
        })}
        <path d={`M${x - 6} ${y + 24}q-12 52 0 104M${right + 6} ${y + 24}q12 52 0 104`} opacity={full} />
      </g>
    </>
  )
}

type Props = {
  /** Which switch conducts. Undefined without power. */
  on?: boolean
  turns: number
  gap: number
  /** At this moment. */
  amps: number
  fill: number
  /** The motor's steady current. */
  motor: number
  limit: number
  /** Fullest of a period. Undefined while nobody knows. */
  most?: number
  charge: number
  cargo: Cargo
  /** 0 on the ground, 1 at the top. */
  lift: number
  mood: Mood
  burnt: boolean
}

/** The winch's supply with the current and the field of this moment. Geometry comes from `board.ts`. */
export function Circuit({ on, turns, gap, amps, fill, motor, limit, most, charge, cargo, lift, mood, burnt }: Props) {
  const powered = on !== undefined
  const [cx] = AT.coil
  const [mx, my] = AT.load
  const [ux, uy] = AT.upper
  const hook = CRANE.floor - TALL[cargo] * LOAD_SIZE - RISE * lift
  const spare = amps - motor
  const show = `${amps.toFixed(limit < 1 ? 2 : 1)} A`
  return (
    <CircuitArt
      {...BOARD}
      top={10}
      state={!powered ? undefined : on ? 'on' : 'off'}
      label={
        burnt ? '上管冒烟了，电路停了'
        : !powered ? `还没通电的电路：电池、上管、下管、绕了 ${turns} 匝线圈的磁芯、电容和吊机的电机`
        : `${on ? '上管接通，电流从电池经过线圈到电机' : '上管断开，下管接通，电流不经过电池'}，${show}，磁芯装到 ${Math.round(fill * 100)}%`
      }
    >
      <Core gap={gap} fill={powered ? fill : 0} />
      <Wires wires={WIRES} />
      {powered ? (
        <>
          <Lit path={on ? LOOPS.on : LOOPS.off} />
          <Flow path={on ? FLOWS.on : FLOWS.off} amps={amps} width={dotWidth(amps / limit)} moved={charge} />
          <Flow path={FLOWS.capacitor} amps={spare} width={dotWidth(spare / limit)} moved={charge} />
          <Flow path={FLOWS.load} amps={motor} width={dotWidth(motor / limit)} moved={charge} />
        </>
      ) : null}
      <Joints at={JOINTS} />
      <Winding turns={turns} />

      <No at={[cx - 44, 24]} n={2} />
      <text className="winch-amps" x={cx + 6} y="30" textAnchor="middle">{powered ? `${show} ${on ? '↗' : '↘'}` : '线圈'}</text>

      <No at={[cx - 17, 106]} n={3} />
      <text className="c-text" x={cx - 5} y="111">磁芯</text>
      <text className="c-text is-small" x={cx} y="131" textAnchor="middle">最满</text>
      <text className={`winch-most${most !== undefined && most > SAFE_FILL ? ' is-high' : ''}`} x={cx} y="152" textAnchor="middle">
        {most === undefined ? '?' : `${Math.round(most * 100)}%`}
      </text>
      {gap > 0 ? <text className="c-text is-small" x={cx} y={CORE_BOX.y + CORE_BOX.height + 15} textAnchor="middle">缝 {gap.toFixed(2)} mm</text> : null}

      <Battery at={AT.battery} />
      <text className="c-text" x="4" y={uy - 12}>12 V</text>
      <Capacitor at={AT.capacitor} />
      <text className="c-text is-small" x={AT.capacitor[0] + 6} y={AT.capacitor[1] + 26}>电容</text>
      <Switch at={AT.upper} closed={on === true} tone="on" />
      <text className="c-text" x={ux - 2} y="38">上管</text>
      <No at={[ux - 14, 33.5]} n={1} />
      <Switch at={AT.lower} closed={on === false} tone="off" upright />
      <text className="c-text" x={AT.lower[0] - 13} y={AT.lower[1] + 5} textAnchor="end">下管</text>
      {burnt ? <Smoke x={ux} y={uy - 8} /> : null}

      <g stroke={INK} strokeWidth="2.5">
        <path d={`M${CRANE.x - 28} 14h54v7h-54z`} fill="#ffc62e" />
        <circle cx={CRANE.x - 8} cy={CRANE.wheel} r="8" fill="#ffffff" />
      </g>
      <path className="winch-rope" d={`M${mx + 20} ${my - 7}L${CRANE.x - 16} ${CRANE.wheel}M${CRANE.x} ${CRANE.wheel}V${hook}`} />
      <path className="winch-ground" d={`M${CRANE.x - 28} ${CRANE.floor + 1.5}h56`} />
      <g transform={`translate(${CRANE.x} ${hook}) scale(${LOAD_SIZE})`}>
        <Load cargo={cargo} />
      </g>
      <text className="c-text is-small" x={CRANE.x - 1} y={CRANE.floor + 17} textAnchor="middle">{CARGO_NAMES[cargo]} {motor} A</text>

      <g className="winch-motor" transform={`translate(${mx} ${my})`}>
        <circle r="21" />
        <g className="g-chip" transform="scale(0.68)">
          <Face mood={mood} x={0} y={-5} />
        </g>
      </g>
      <text className="c-text is-small" x={mx + 6} y={my + 36}>电机</text>
    </CircuitArt>
  )
}
